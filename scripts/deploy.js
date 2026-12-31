// Publishes dist/ to the gh-pages branch, which GitHub Pages serves.
//
// GitHub keeps a site's own web address in a CNAME file on that branch. Publishing replaces
// everything there, so this puts the file back. Without it the site would lose its address.
import { execFileSync } from 'node:child_process';
import ghpages from 'gh-pages';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

/** The address set for this repository, or undefined. Throws if GitHub can't be reached, so nothing is published. */
const currentAddress = () => {
  if (!git('ls-remote', '--heads', 'origin', 'gh-pages').trim()) return undefined;
  git('fetch', '--quiet', 'origin', 'gh-pages');
  if (!git('ls-tree', '--name-only', 'FETCH_HEAD', 'CNAME').trim()) return undefined;
  return git('show', 'FETCH_HEAD:CNAME').trim();
};

const cname = currentAddress();
await ghpages.publish('dist', { nojekyll: true, cname });
console.log(cname ? `Published, keeping the address ${cname}` : 'Published');
