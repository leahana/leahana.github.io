import { execFile, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { catalog, checkedFile, digest, git, validImage } from './library.mjs';

const run = promisify(execFile);
const github = /^(?:https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)leahana\/blog-images(?:\.git)?$/i;

function checkTarget(repo, testRemote) {
  const urls = ['fetch', 'push'].map(mode => mode === 'push'
    ? git(repo, 'remote', 'get-url', '--push', '--all', 'origin')
    : git(repo, 'remote', 'get-url', '--all', 'origin'));
  if (!urls.every(url => testRemote ? url === testRemote : github.test(url))) {
    throw new Error('origin 必须仅指向 leahana/blog-images，请检查图床远端');
  }
  if (git(repo, 'branch', '--show-current') !== 'dev') throw new Error('只能从 dev 分支发布');
  const gitDir = git(repo, 'rev-parse', '--absolute-git-dir');
  for (const state of ['MERGE_HEAD','CHERRY_PICK_HEAD','REVERT_HEAD','rebase-apply','rebase-merge']) {
    if (fs.existsSync(path.join(gitDir, state))) throw new Error('请先完成图床仓库正在进行的 Git 操作');
  }
}

// 用具体提交号推送，不将同时发生的其他提交带到远端。
function verifyCommit(repo, commit, parent, name, hash) {
  const parents = git(repo, 'show', '-s', '--format=%P', commit);
  if (parents !== parent) throw new Error('本地与远端提交不同，请先手动同步图床 dev 分支');
  const files = git(repo, 'diff', '--no-renames', '--name-only', '-z', parent, commit, '--');
  const message = git(repo, 'show', '-s', '--format=%B', commit);
  if (files !== name + '\0' || !message.endsWith('Gallery-SHA256: ' + hash)) {
    throw new Error('本地与远端有其他提交差异，请先手动同步图床 dev 分支');
  }
  const blob = execFileSync('git', ['cat-file', 'blob', commit + ':' + name], {
    cwd: repo, windowsHide: true, maxBuffer: 11 * 1024 * 1024
  });
  if (digest(blob) !== hash) throw new Error('提交内容与预览不同，已停止推送');
}

export async function publish(blog, repo, key, hash, testRemote) {
  checkTarget(repo, testRemote);
  const options = { cwd:repo, timeout:60000, windowsHide:true,
    env: { ...process.env, GIT_TERMINAL_PROMPT:'0', GCM_INTERACTIVE:'never' } };
  const remote = await run('git', ['ls-remote', '--exit-code', 'origin', 'refs/heads/dev'], options)
    .catch(() => { throw new Error('无法读取远端 dev，请检查网络、分支和本机 Git 登录'); });
  const parent = remote.stdout.split(/\s/)[0];
  checkTarget(repo, testRemote);
  const item = catalog(blog, repo).items.find(entry => entry.key === key && entry.pending);
  if (!item || item.hash !== hash) throw new Error('图片已改变或不在待发布列表，请刷新后重新查看');
  const name = item.name;
  if (!/^(?:[\w-]+\/)+[\w-]+\.(?:png|webp|jpe?g)$/i.test(name) || item.size > 10485760 ||
      !validImage(name, fs.readFileSync(checkedFile(repo, name)))) {
    throw new Error('只支持发布图床目录中 10 MB 以内的 PNG、JPEG 或 WebP 图片');
  }
  let head = git(repo, 'rev-parse', 'HEAD');
  if (head === parent) {
    if (git(repo, 'diff', '--cached', '--name-only', '--', name) &&
        git(repo, 'diff', '--name-only', '--', name)) {
      throw new Error('该图有部分暂存的更改，请先在 Git 中处理');
    }
    try {
      git(repo, 'add', '--intent-to-add', '--', name);
      git(repo, 'commit', '--only', '-m', 'content(images): publish ' + path.posix.basename(name),
        '-m', 'Gallery-SHA256: ' + hash, '--', name);
    } catch {
      throw new Error('图片提交失败，请检查图床 Git 作者信息、暂存状态及提交钩子');
    }
    head = git(repo, 'rev-parse', 'HEAD');
  }
  // 推送失败时保留本地提交。仅允许重试同一张图片的同一份内容。
  verifyCommit(repo, head, parent, name, hash);
  checkTarget(repo, testRemote);
  await run('git', ['push', '--no-follow-tags', '--recurse-submodules=no', 'origin',
    head + ':refs/heads/dev'], options).catch(() => {
    throw new Error('已在本地提交，推送失败。请检查网络、Git 凭据和远端更新，随后可重试此图');
  });
  return { commit: head, url: item.url };
}
