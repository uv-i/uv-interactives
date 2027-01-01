"${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.1/blender.exe}" -b --factory-startup --python uv.py -- d="$PWD" o="$PWD/$1.png" "${@:2}" 2>&1 | grep -E "@@|Error|line "
