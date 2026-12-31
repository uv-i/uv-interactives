# Bakes the room for the site. Needs Blender, and Python with numpy + Pillow. Working files go to ../bake (do not commit them).
mkdir -p ../bake
B="/c/Program Files/Blender Foundation/Blender 5.1/blender.exe"; D="$(cygpath -m "$PWD")"; export PYTHONPATH="$(cygpath -w "$PWD/../np")"
PYTHONPATH= timeout 100 "$B" -b --factory-startup --python bake.py -- x=1 "$D" 2>&1 | grep -E "@@|Error"
for q in "light ${1:-128}" "ao 48"; do set -- $q; PYTHONPATH= timeout 200 "$B" -b ../bake/room.blend --python light.py -- pass=$1 spp=$2 "$D" 2>&1 | grep -E "@@|rror:" & done; wait
python pack.py D:/uvi/Website/uv-i/public/room
