#!/usr/bin/env node
'use strict';

/*
 * req-board — 研发需求全景看板（只读服务）
 *
 * 零依赖：仅用 Node 内置模块（http / fs / path / child_process / url）。
 * 只读：全程不写、不建任何文件。半交互靠前端把命令复制到剪贴板，执行回 AI 对话。
 * 无状态：每次 /api/board 请求实时重读 git + Obsidian 推断，不落任何状态文件。
 *
 * 路径约定：
 *   process.cwd()  = 用户当前 git 项目目录（采集 worktree 的地方）
 *   __dirname      = 本 skill 真实源目录（读 references/ui.html 的地方，realpath 已解析）
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const { execFileSync, spawn } = require('child_process');
const { URL } = require('url');

// ── 参数解析 ──────────────────────────────────────────────
const argv = process.argv.slice(2);
function argValue(name, fallback) {
  const hit = argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
}
const START_PORT = parseInt(argValue('port', '39100'), 10) || 39100;
const NO_OPEN = argv.includes('--no-open');
const MAX_PORT_RETRY = 20;

const CWD = process.cwd();
const UI_HTML = path.join(__dirname, 'references', 'ui.html');
const OBSIDIAN_VAULT = process.env.OBSIDIAN_VAULT || '';

// ── 通用工具 ──────────────────────────────────────────────
// execFile 数组传参，绝不拼 shell，防命令注入。失败一律吞掉返回默认值。
function git(args, opts) {
  try {
    return execFileSync('git', args, {
      cwd: CWD,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 8000,
      ...opts,
    }).trim();
  } catch (_) {
    return '';
  }
}

// git 仓库根目录（cwd 所在仓库主根，非 worktree 自身）
function gitRoot() {
  const porcelain = git(['worktree', 'list', '--porcelain']);
  if (porcelain) {
    const first = porcelain.split('\n').find((l) => l.startsWith('worktree '));
    if (first) return first.slice('worktree '.length).trim();
  }
  return git(['rev-parse', '--show-toplevel']) || '';
}

// 主分支名：origin/HEAD → main → master
function mainBranch() {
  const head = git(['symbolic-ref', 'refs/remotes/origin/HEAD']);
  if (head) return head.replace(/^refs\/remotes\/origin\//, '');
  const branches = git(['branch', '-a', '--format=%(refname:short)']);
  if (/(^|\n)main($|\n)/.test(branches)) return 'main';
  if (/(^|\n)master($|\n)/.test(branches)) return 'master';
  return 'main';
}

// 手写 frontmatter 解析：只取首个 ---...--- 块，逐行 key: value 去引号。不引 yaml 包。
function readFrontmatter(file) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch (_) {
    return null;
  }
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return {};
  const fm = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
    if (!kv) continue;
    let val = kv[2].trim();
    val = val.replace(/^["']|["']$/g, ''); // 去成对引号
    fm[kv[1]] = val;
  }
  return fm;
}

// 从描述/分支名提取裸 req-id（去 feat//fix//refactor/ 前缀）
function bareReqId(name) {
  return String(name || '').replace(/^(feat|fix|refactor)\//, '');
}

// ── git worktree 采集 ────────────────────────────────────
// 返回 [{ path, branch, bare, isMain, dirty, lastCommit, merged }]
function collectWorktrees() {
  const porcelain = git(['worktree', 'list', '--porcelain']);
  if (!porcelain) return [];
  const MAIN = mainBranch();
  git(['fetch', 'origin', '--quiet']); // 尽力刷新，失败无所谓
  const blocks = porcelain.split(/\n\n+/).filter(Boolean);
  const list = [];
  blocks.forEach((block, idx) => {
    const wtLine = block.split('\n').find((l) => l.startsWith('worktree '));
    if (!wtLine) return;
    const wtPath = wtLine.slice('worktree '.length).trim();
    const brLine = block.split('\n').find((l) => l.startsWith('branch '));
    const branch = brLine
      ? brLine.slice('branch '.length).replace(/^refs\/heads\//, '').trim()
      : '(detached)';
    const isMain = idx === 0;
    // 未提交变更计数
    const status = git(['-C', wtPath, 'status', '--porcelain']);
    const dirty = status ? status.split('\n').filter(Boolean).length : 0;
    // 最近提交
    const lastCommit = git(['-C', wtPath, 'log', '-1', '--format=%s (%cr)']);
    const bare = bareReqId(branch);
    list.push({
      path: wtPath,
      branch,
      bare,
      isMain,
      dirty,
      lastCommit,
      merged: isMain ? null : mergeStatus(branch, bare, MAIN),
      commitsAhead: isMain ? null : commitsAhead(branch, MAIN),
    });
  });
  return list;
}

// 分支相对 origin/MAIN 的领先 commit 数（未合并的量级）
function commitsAhead(branch, MAIN) {
  const base = git(['merge-base', `origin/${MAIN}`, branch]);
  if (!base) return null;
  const out = git(['rev-list', '--count', `${base}..${branch}`]);
  const n = parseInt(out, 10);
  return Number.isNaN(n) ? null : n;
}

// 合并状态判断（移植 req-worktree 三重判断，并修正空分支误判）：
//   'ff'      标准合并（fast-forward / merge commit）—— 确定已合并
//   'squash'  改动已全落 MAIN 但非标准合并 —— 疑似 squash/rebase 合并
//   'log'     MAIN 历史里按 req-id 命中 commit —— 疑似已合并
//   'no'      未合并，或分支刚 fork 尚无独立 commit（未开始）
//
// 关键点：git branch --merged 会把「刚 fork、无任何独立 commit 的空分支」也算作已合并
// （其 tip 本就是 main 的祖先）。这类分支其实是「未开始」，不该判为已归档。
// 因此以 git cherry 为主判据：cherry 空 = 分支无独立 commit → 未合并；
// cherry 有行但无 '+' = 全部 commit 已在 main 有等价 → 已合并。
function mergeStatus(branch, bare, MAIN) {
  // logInMain：main 历史里按 req-id 查 merge/commit 痕迹（第三招，多处复用）
  const logInMain = () => {
    const logHit = git(['log', `origin/${MAIN}`, '--oneline', '-n', '200']);
    return !!(logHit && bare && logHit.toLowerCase().includes(bare.toLowerCase()));
  };

  const cherry = git(['cherry', `origin/${MAIN}`, branch]);
  // cherry 空：分支相对 main 没有「独有」commit。两种情况需靠 log 判据区分：
  //   (a) 分支刚 fork、从没 commit（未开始）→ log 查不到 → 'no'
  //   (b) 分支已被标准 merge 进 main，原 commit 仍在 main 可达（cherry 也算空）→ log 命中 → 'log'
  if (cherry === '') return logInMain() ? 'log' : 'no';

  const lines = cherry.split('\n').filter(Boolean);
  const unmerged = lines.filter((l) => l.startsWith('+')).length;
  if (unmerged === 0) {
    // 分支的 commit 已全部落到 main（有等价 patch）。区分标准合并 vs squash/rebase：
    const merged = git(['branch', '-a', '--merged', `origin/${MAIN}`]);
    const hit =
      merged &&
      merged
        .split('\n')
        .map((l) => l.replace(/^[*+]?\s*/, '').replace(/^remotes\/origin\//, '').trim())
        .some((b) => b === branch);
    return hit ? 'ff' : 'squash';
  }
  // 仍有未合并 commit：按 req-id 在 main 历史兜底查 squash 痕迹
  return logInMain() ? 'log' : 'no';
}

// ── Obsidian 产物扫描 ────────────────────────────────────
function safeReaddir(dir) {
  try {
    return fs.readdirSync(dir, { withFileTypes: true });
  } catch (_) {
    return [];
  }
}

// 扫描 Projects/<领域>/<req-id>/：返回 { [reqId]: { domain, dir, prd, techDoc, retro, date, name } }
function scanProjects() {
  const map = {};
  if (!OBSIDIAN_VAULT) return map;
  const projRoot = path.join(OBSIDIAN_VAULT, 'Projects');
  for (const domainEnt of safeReaddir(projRoot)) {
    if (!domainEnt.isDirectory()) continue;
    const domain = domainEnt.name;
    const domainDir = path.join(projRoot, domain);
    for (const reqEnt of safeReaddir(domainDir)) {
      if (!reqEnt.isDirectory()) continue;
      const reqId = reqEnt.name;
      const dir = path.join(domainDir, reqId);
      const files = safeReaddir(dir).filter((f) => f.isFile()).map((f) => f.name);
      const prd = files.find((f) => f === 'prd-analysis.md') || null;
      const techDoc = files.find((f) => /^tech-doc.*\.md$/.test(f)) || null;
      const retro = files.find((f) => f === 'retro.md') || null;
      // 需求目录下全部 markdown 文档（不止固定三类）：供中栏「文档」列表全量展示
      const docs = files
        .filter((f) => /\.md$/i.test(f))
        .sort()
        .map((f) => ({ name: f, path: path.join(dir, f) }));
      let date = '';
      let name = reqId;
      if (prd) {
        const fm = readFrontmatter(path.join(dir, prd)) || {};
        date = fm.date || '';
        name = fm.title || fm.name || reqId;
      }
      map[reqId] = {
        domain,
        dir,
        prd: prd ? path.join(dir, prd) : null,
        techDoc: techDoc ? path.join(dir, techDoc) : null,
        retro: retro ? path.join(dir, retro) : null,
        docs,
        date,
        name,
      };
    }
  }
  return map;
}

// 领域库概览：扫描 Areas/<领域>/，统计四件套是否齐备
function scanAreas() {
  const areas = [];
  if (!OBSIDIAN_VAULT) return areas;
  const areaRoot = path.join(OBSIDIAN_VAULT, 'Areas');
  for (const ent of safeReaddir(areaRoot)) {
    if (!ent.isDirectory()) continue;
    const dir = path.join(areaRoot, ent.name);
    const files = safeReaddir(dir).filter((f) => f.isFile()).map((f) => f.name);
    areas.push({
      domain: ent.name,
      hasReadme: files.includes('README.md'),
      hasReqFlow: files.includes('需求流水.md'),
      hasCode: files.includes('代码实现.md'),
      hasRules: files.includes('业务规则.md'),
    });
  }
  return areas;
}

// flow-metrics.jsonl：逐行 try/catch JSON.parse，坏行跳过
function parseMetrics() {
  const rows = [];
  let file = '';
  if (OBSIDIAN_VAULT) {
    file = path.join(OBSIDIAN_VAULT, 'Journal', 'flow-metrics.jsonl');
  } else {
    const root = gitRoot();
    if (root) file = path.join(root, '.claude', 'flow-metrics.jsonl');
  }
  if (!file) return rows;
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch (_) {
    return rows;
  }
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim();
    if (!t) continue;
    try {
      rows.push(JSON.parse(t));
    } catch (_) {
      /* 坏行跳过 */
    }
  }
  return rows;
}

// ── 阶段推断（移植 skills/req/SKILL.md 六阶段表）────────────
// 输入：worktree 记录（可空）+ 该 req 的 Obsidian 产物（可空）
// 输出：{ stage, next }（next = 建议的下一步命令，供半交互按钮）
function inferStage(wt, proj) {
  const hasPrd = !!(proj && proj.prd);
  const hasTechDoc = !!(proj && proj.techDoc);
  const hasRetro = !!(proj && proj.retro);
  const reqId = (proj && proj.dir && path.basename(proj.dir)) || (wt && wt.bare) || '';

  if (hasRetro) {
    return { stage: '已归档', next: null };
  }
  // 分支已合并但无 retro → 待归档
  if (wt && (wt.merged === 'ff' || wt.merged === 'squash' || wt.merged === 'log')) {
    return { stage: '待归档', next: `/req-done ${reqId}` };
  }
  if (hasTechDoc) {
    // 有方案：看分支有没有实质 commit
    if (wt && wt.commitsAhead && wt.commitsAhead > 0) {
      if (wt.dirty === 0) {
        return { stage: '待评审', next: `/req-review` };
      }
      return { stage: '编码中', next: `/req-review` };
    }
    // 有方案但分支无 commit（或无 worktree）→ 方案设计刚完成，准备编码
    return { stage: '方案设计', next: `/req-test` };
  }
  if (hasPrd) {
    // 有 PRD 分析、无方案 → 该写方案
    return { stage: '需求分析', next: `/tech-doc --from-prd` };
  }
  // 只有 worktree/分支，无任何产物
  if (wt) {
    if (wt.commitsAhead && wt.commitsAhead > 0) {
      return { stage: '编码中', next: `/req-review` };
    }
    return { stage: '需求分析', next: `/prd-analyze` };
  }
  return { stage: '需求分析', next: `/prd-analyze` };
}

// ── 组装全景 board ───────────────────────────────────────
function buildBoard() {
  const worktrees = collectWorktrees();
  const projects = scanProjects();
  const areas = scanAreas();
  const metrics = parseMetrics();

  // pipeline：以 worktree 为主线（在途），叠加对应 Obsidian 产物；
  // 再补上「有 Obsidian 产物但无 worktree」的 req（可能已清理 worktree，仍在途）
  const pipeline = [];
  const seen = new Set();

  for (const wt of worktrees) {
    if (wt.isMain) continue; // 主仓库不算在途需求
    const proj = projects[wt.bare] || null;
    const { stage, next } = inferStage(wt, proj);
    seen.add(wt.bare);
    pipeline.push({
      reqId: wt.bare,
      name: (proj && proj.name) || wt.bare,
      domain: (proj && proj.domain) || null,
      date: (proj && proj.date) || '',
      branch: wt.branch,
      stage,
      next,
      merged: wt.merged,
      dirty: wt.dirty,
      commitsAhead: wt.commitsAhead,
      lastCommit: wt.lastCommit,
      hasPrd: !!(proj && proj.prd),
      hasTechDoc: !!(proj && proj.techDoc),
      hasRetro: !!(proj && proj.retro),
      files: proj
        ? { prd: proj.prd, techDoc: proj.techDoc, retro: proj.retro }
        : { prd: null, techDoc: null, retro: null },
      docs: (proj && proj.docs) || [],
    });
  }

  for (const [reqId, proj] of Object.entries(projects)) {
    if (seen.has(reqId)) continue;
    if (proj.retro) continue; // 已归档且无 worktree → 不进在途流水
    const { stage, next } = inferStage(null, proj);
    pipeline.push({
      reqId,
      name: proj.name || reqId,
      domain: proj.domain || null,
      date: proj.date || '',
      branch: null,
      stage,
      next,
      merged: null,
      dirty: null,
      commitsAhead: null,
      lastCommit: null,
      hasPrd: !!proj.prd,
      hasTechDoc: !!proj.techDoc,
      hasRetro: !!proj.retro,
      files: { prd: proj.prd, techDoc: proj.techDoc, retro: proj.retro },
      docs: proj.docs || [],
    });
  }

  // 按 date 降序（无 date 排最后）
  pipeline.sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  // branch → worktree 路径映射（供 agent 按需求锁定工作目录）
  const worktreePaths = {};
  for (const wt of worktrees) {
    if (wt.branch && wt.branch !== '(detached)') worktreePaths[wt.branch] = wt.path;
  }

  return {
    generatedAt: new Date().toISOString(),
    cwd: CWD,
    obsidian: !!OBSIDIAN_VAULT,
    agentAvailable: claudeAvailable(),
    pipeline,
    areas,
    metrics,
    worktreePaths,
  };
}

// ── 文件预览白名单校验（防目录穿越）─────────────────────
// 仅允许 $OBSIDIAN_VAULT 与当前 git 仓库根目录前缀下的文件
function resolveAllowed(reqPath) {
  if (!reqPath) return null;
  const allowRoots = [];
  if (OBSIDIAN_VAULT) allowRoots.push(path.resolve(OBSIDIAN_VAULT));
  const root = gitRoot();
  if (root) allowRoots.push(path.resolve(root));
  if (allowRoots.length === 0) return null;
  const resolved = path.resolve(reqPath);
  for (const base of allowRoots) {
    // 必须严格落在白名单目录内（加分隔符防 /foo 命中 /foobar）
    if (resolved === base || resolved.startsWith(base + path.sep)) {
      return resolved;
    }
  }
  return null;
}

function sendJson(res, obj, code) {
  const body = JSON.stringify(obj);
  res.writeHead(code || 200, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

// ── Claude Code agent 会话管理（spawn CLI，零依赖）──────────
// 每个会话 = 一个持久 claude 子进程（stream-json 双向流）。
// agentSessions: Map<key, { child, cwd, sessionId, buf, clients:Set<res>, closed }>
// 权限模型：--permission-mode acceptEdits（headless 无逐条 y/n 握手，靠参数控权）。
// cwd 强制走 resolveAgentCwd 白名单，爆炸半径收敛到 gitRoot / worktree / vault 子树。
const agentSessions = new Map();
let agentSeq = 0;

// 探测 claude CLI 是否可用（结果缓存，避免每次开会话都 spawn 一次）
let claudeOk = null;
function claudeAvailable() {
  if (claudeOk !== null) return claudeOk;
  try {
    execFileSync('claude', ['--version'], {
      timeout: 5000,
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    claudeOk = true;
  } catch (_) {
    claudeOk = false;
  }
  return claudeOk;
}

// 读 POST body（限 64KB，防滥用），解析 JSON
function readBody(req, cb) {
  let data = '';
  let tooLarge = false;
  req.on('data', (chunk) => {
    data += chunk;
    if (data.length > 64 * 1024) {
      tooLarge = true;
      req.destroy();
    }
  });
  req.on('end', () => {
    if (tooLarge) return cb(new Error('body too large'));
    try {
      cb(null, data ? JSON.parse(data) : {});
    } catch (e) {
      cb(e);
    }
  });
  req.on('error', (e) => cb(e));
}

// agent cwd 白名单：gitRoot / OBSIDIAN_VAULT / 所有 worktree 路径的子树。
// 不传则默认 gitRoot。防目录穿越（resolve 后严格 startsWith）。
function resolveAgentCwd(reqPath) {
  const roots = [];
  const root = gitRoot();
  if (root) roots.push(path.resolve(root));
  if (OBSIDIAN_VAULT) roots.push(path.resolve(OBSIDIAN_VAULT));
  const porcelain = git(['worktree', 'list', '--porcelain']);
  if (porcelain) {
    porcelain.split('\n').forEach((l) => {
      if (l.startsWith('worktree ')) {
        roots.push(path.resolve(l.slice('worktree '.length).trim()));
      }
    });
  }
  if (!reqPath) return root ? path.resolve(root) : null;
  const resolved = path.resolve(reqPath);
  for (const base of roots) {
    if (resolved === base || resolved.startsWith(base + path.sep)) return resolved;
  }
  return null;
}

// 起一个持久 claude 子进程，返回会话 key。cwd 已校验。
function startAgentSession(cwd) {
  const key = 'a' + Date.now().toString(36) + (++agentSeq);
  const args = [
    '--input-format', 'stream-json',
    '--output-format', 'stream-json',
    '--include-partial-messages',
    '--verbose',
    '--permission-mode', 'acceptEdits',
    '-p',
  ];
  const child = spawn('claude', args, {
    cwd,
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  const sess = { child, cwd, sessionId: null, buf: '', clients: new Set(), closed: false };
  agentSessions.set(key, sess);

  // stdout 逐行拆分（手写，与探测脚本同款），解析 JSON 后广播给 SSE 客户端
  child.stdout.on('data', (chunk) => {
    sess.buf += chunk.toString();
    let idx;
    while ((idx = sess.buf.indexOf('\n')) >= 0) {
      const line = sess.buf.slice(0, idx);
      sess.buf = sess.buf.slice(idx + 1);
      const trimmed = line.trim();
      if (!trimmed) continue;
      let evt;
      try {
        evt = JSON.parse(trimmed);
      } catch (_) {
        continue; // 坏行跳过
      }
      // 记 session_id（用于日志/续接）
      if (evt.type === 'system' && evt.subtype === 'init' && evt.session_id) {
        sess.sessionId = evt.session_id;
      }
      // 折叠 hook 噪声：不透传给前端
      if (evt.type === 'system' &&
          (evt.subtype === 'hook_started' || evt.subtype === 'hook_response' ||
           evt.subtype === 'hook_progress')) {
        continue;
      }
      broadcast(sess, trimmed);
    }
  });
  child.stderr.on('data', (d) => {
    broadcast(sess, JSON.stringify({ type: 'stderr', text: d.toString() }));
  });
  child.on('close', (code) => {
    sess.closed = true;
    broadcast(sess, JSON.stringify({ type: 'closed', code }));
    sess.clients.forEach((c) => { try { c.end(); } catch (_) {} });
    sess.clients.clear();
  });
  child.on('error', (e) => {
    sess.closed = true;
    broadcast(sess, JSON.stringify({ type: 'fatal', text: String(e && e.message) }));
  });
  return key;
}

// 把一行事件文本以 SSE 帧广播给该会话所有连接的浏览器
function broadcast(sess, line) {
  const frame = 'data: ' + line + '\n\n';
  sess.clients.forEach((res) => {
    try { res.write(frame); } catch (_) {}
  });
}

// 向会话喂一轮用户输入
function feedAgent(sess, text) {
  if (!sess || sess.closed || !sess.child.stdin.writable) return false;
  const msg = JSON.stringify({
    type: 'user',
    message: { role: 'user', content: [{ type: 'text', text: String(text) }] },
  });
  try {
    sess.child.stdin.write(msg + '\n');
    return true;
  } catch (_) {
    return false;
  }
}

// ── 请求处理 ──────────────────────────────────────────────
function handle(req, res) {
  let parsed;
  try {
    parsed = new URL(req.url, 'http://127.0.0.1');
  } catch (_) {
    res.writeHead(400).end('bad request');
    return;
  }
  const pathname = parsed.pathname;

  if (pathname === '/' || pathname === '/index.html') {
    fs.readFile(UI_HTML, (err, data) => {
      if (err) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('无法读取 ui.html：' + err.message);
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(data);
    });
    return;
  }

  if (pathname === '/api/board') {
    // 无状态实时重算；任何异常都兜底返回空结构，绝不 500
    try {
      sendJson(res, buildBoard());
    } catch (e) {
      sendJson(res, {
        generatedAt: new Date().toISOString(),
        cwd: CWD,
        obsidian: !!OBSIDIAN_VAULT,
        pipeline: [],
        areas: [],
        metrics: [],
        error: String(e && e.message),
      });
    }
    return;
  }

  if (pathname === '/api/file') {
    const target = resolveAllowed(parsed.searchParams.get('path'));
    if (!target) {
      sendJson(res, { error: '路径不在白名单内或未提供' }, 403);
      return;
    }
    fs.readFile(target, 'utf8', (err, data) => {
      if (err) {
        sendJson(res, { error: '读取失败：' + err.message }, 404);
        return;
      }
      // 只读文本预览，截断超大文件
      const MAX = 200 * 1024;
      const truncated = data.length > MAX;
      sendJson(res, {
        path: target,
        content: truncated ? data.slice(0, MAX) : data,
        truncated,
      });
    });
    return;
  }

  // ── agent 能力探测（前端据此显隐对话页）──
  if (pathname === '/api/agent/probe') {
    sendJson(res, { available: claudeAvailable() });
    return;
  }

  // ── 开会话：POST {cwd, reqId} → spawn 持久 claude 进程 ──
  if (pathname === '/api/agent/session' && req.method === 'POST') {
    if (!claudeAvailable()) {
      sendJson(res, { error: '本机未安装 claude CLI，agent 不可用' }, 503);
      return;
    }
    readBody(req, (err, body) => {
      if (err) { sendJson(res, { error: '请求体无效：' + err.message }, 400); return; }
      const cwd = resolveAgentCwd(body && body.cwd);
      if (!cwd) { sendJson(res, { error: 'cwd 不在白名单内' }, 403); return; }
      try {
        const key = startAgentSession(cwd);
        sendJson(res, { key, cwd });
      } catch (e) {
        sendJson(res, { error: '启动失败：' + String(e && e.message) }, 500);
      }
    });
    return;
  }

  // ── SSE 事件流：GET /api/agent/stream?key= ──
  if (pathname === '/api/agent/stream') {
    const key = parsed.searchParams.get('key');
    const sess = key && agentSessions.get(key);
    if (!sess) { sendJson(res, { error: '会话不存在' }, 404); return; }
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store',
      Connection: 'keep-alive',
    });
    res.write('retry: 2000\n\n');
    sess.clients.add(res);
    // 心跳防中间层断流
    const hb = setInterval(() => { try { res.write(': hb\n\n'); } catch (_) {} }, 20000);
    req.on('close', () => {
      clearInterval(hb);
      sess.clients.delete(res);
    });
    return;
  }

  // ── 喂一轮输入：POST {key, text} ──
  if (pathname === '/api/agent/input' && req.method === 'POST') {
    readBody(req, (err, body) => {
      if (err) { sendJson(res, { error: '请求体无效：' + err.message }, 400); return; }
      const sess = body && body.key && agentSessions.get(body.key);
      if (!sess) { sendJson(res, { error: '会话不存在' }, 404); return; }
      const ok = feedAgent(sess, body.text || '');
      sendJson(res, { ok });
    });
    return;
  }

  // ── 结束会话：POST {key} ──
  if (pathname === '/api/agent/stop' && req.method === 'POST') {
    readBody(req, (err, body) => {
      if (err) { sendJson(res, { error: '请求体无效：' + err.message }, 400); return; }
      const key = body && body.key;
      const sess = key && agentSessions.get(key);
      if (sess) {
        try { sess.child.kill(); } catch (_) {}
        agentSessions.delete(key);
      }
      sendJson(res, { ok: true });
    });
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('not found');
}

// ── 打开浏览器（失败静默）────────────────────────────────
function openBrowser(addr) {
  if (NO_OPEN) return;
  let cmd;
  let args;
  if (process.platform === 'darwin') {
    cmd = 'open';
    args = [addr];
  } else if (process.platform === 'win32') {
    cmd = 'cmd';
    args = ['/c', 'start', '', addr];
  } else {
    cmd = 'xdg-open';
    args = [addr];
  }
  try {
    const child = spawn(cmd, args, { stdio: 'ignore', detached: true });
    child.on('error', () => {});
    child.unref();
  } catch (_) {
    /* 静默 */
  }
}

// ── 启动（端口占用自增重试）──────────────────────────────
function listen(port, attempt) {
  const server = http.createServer(handle);
  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE' && attempt < MAX_PORT_RETRY) {
      listen(port + 1, attempt + 1);
    } else if (err.code === 'EADDRINUSE') {
      console.error(
        `端口 ${START_PORT}–${port} 均被占用，请用 --port= 手动指定一个空闲端口。`
      );
      process.exit(1);
    } else {
      console.error('启动失败：', err.message);
      process.exit(1);
    }
  });
  server.listen(port, '127.0.0.1', () => {
    const addr = `http://127.0.0.1:${port}`;
    console.log('req-board 看板已启动：' + addr);
    console.log('采集目录（cwd）：' + CWD);
    console.log('Obsidian：' + (OBSIDIAN_VAULT || '(未配置，领域库/趋势留占位)'));
    console.log('Claude Agent：' + (claudeAvailable() ? '可用（默认 acceptEdits）' : '未装 claude CLI，对话页降级'));
    console.log('按 Ctrl+C 关闭。');
    openBrowser(addr);
  });

  const shutdown = () => {
    // 先 kill 所有 agent 子进程，避免残留
    agentSessions.forEach((sess) => { try { sess.child.kill(); } catch (_) {} });
    agentSessions.clear();
    server.close(() => process.exit(0));
    // 兜底：2s 内没关干净就强退
    setTimeout(() => process.exit(0), 2000).unref();
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

listen(START_PORT, 0);
