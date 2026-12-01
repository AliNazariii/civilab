import {execFileSync} from 'node:child_process';
import {cp,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const git=(cwd,...args)=>execFileSync('git',args,{cwd,encoding:'utf8',stdio:['ignore','pipe','inherit']}).trim();
const source=git(root,'rev-parse','HEAD');
const remote=git(root,'remote','get-url','origin');
const work=await mkdtemp(join(tmpdir(),'civilab-pages-'));
try {
  await cp(join(root,'dist'),work,{recursive:true});
  git(work,'init','--quiet','-b','gh-pages');
  git(work,'remote','add','origin',remote);
  if(git(work,'ls-remote','--heads','origin','refs/heads/gh-pages')){
    git(work,'fetch','--quiet','--depth=1','origin','gh-pages');
    // Keep an empty index so deleted build outputs disappear from the new tree.
    git(work,'reset','--soft','FETCH_HEAD');
  }
  git(work,'add','--all');
  const tree=git(work,'write-tree');
  if(git(work,'rev-list','--all') && tree===git(work,'rev-parse','HEAD^{tree}')){
    console.log('همین خروجی پیش‌تر منتشر شده است.');
  } else {
    git(work,'commit','--quiet','-m','انتشار نسخهٔ '+source.slice(0,12));
    git(work,'push','origin','gh-pages');
    console.log('خروجی ایستا به شاخهٔ gh-pages فرستاده شد.');
  }
} finally {
  await rm(work,{recursive:true,force:true});
}
