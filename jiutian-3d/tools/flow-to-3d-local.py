"""本地出包入口。可在任意目录执行，仅依赖 Blender 5.3 和已签入的 PNG。

python tools/flow-to-3d-local.py --sample     # 构建网页并仅替换 dist 中的主角样板
python tools/flow-to-3d-local.py --full       # 装配全部正式模型后构建网页
--paint 重新栅格化矢量原稿（可选，需 Pillow、resvg-py）。
"""
import argparse
import os
from pathlib import Path
import shutil
import subprocess
import sys

TOOLS = Path(__file__).resolve().parent
ROOT = TOOLS.parent


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--sample', action='store_true')
    mode.add_argument('--full', action='store_true')
    parser.add_argument('--paint', action='store_true')
    parser.add_argument('--blender', default=os.environ.get('BLENDER_PATH') or
                        shutil.which('blender') or r'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe')
    args = parser.parse_args()

    def run(*argv):
        subprocess.run(argv, cwd=ROOT, check=True)

    if args.paint:
        run(sys.executable, '-B', TOOLS/'v23_atlas.py')
    if args.sample:
        run('node', 'build.mjs')
    run(args.blender, '-b', '--factory-startup', '--python-exit-code', '1',
        '-P', TOOLS/'build-rig3d-flow.py', '--', '--sample' if args.sample else '--full')
    if args.full:
        run('node', 'build.mjs')


if __name__ == '__main__':
    main()
