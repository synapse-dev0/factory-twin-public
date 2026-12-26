"""Recreate the offline SC subsets with libharfbuzz-subset and the Noto CJK TTCs."""
import ctypes as c
from pathlib import Path
import sys
root = Path(__file__).resolve().parents[1]
directory = Path(sys.argv[1] if len(sys.argv)>1 else '/usr/share/fonts/opentype/noto')
target = root/'src/rig/fonts'
target.mkdir(exist_ok=True)
chars = set('，。？（）【】“”《》、：！－＋～·×')
for path in (root/'src').rglob('*'):
    if path.suffix in {'.jsx','.js','.css'}:
        chars.update(ch for ch in path.read_text() if ord(ch)>=0x3000)
hb=c.CDLL('libharfbuzz-subset.so.0')
P,I,S=c.c_void_p,c.c_uint,c.c_char_p
def call(name,out,*args):
    fn=getattr(hb,'hb_'+name)
    fn.restype=out
    fn.argtypes=args
    return fn
for weight in ('Regular','Medium','Bold'):
    blob=call('blob_create_from_file_or_fail',P,S)(bytes(directory/f'NotoSansCJK-{weight}.ttc'))
    if not blob: raise FileNotFoundError(weight)
    face=call('face_create',P,P,I)(blob,2)
    opt=call('subset_input_create_or_fail',P)()
    charset=call('subset_input_unicode_set',P,P)(opt)
    add=call('set_add',None,P,I)
    for ch in sorted(chars): add(charset,ord(ch))
    subset=call('subset_or_fail',P,P,P)(face,opt)
    if not subset: raise ValueError(weight)
    data=call('face_reference_blob',P,P)(subset)
    length=I()
    ptr=call('blob_get_data',P,P,c.POINTER(I))(data,c.byref(length))
    (target/f'SC-{weight}.otf').write_bytes(c.string_at(ptr,length.value))
    print(weight,len(chars),'requested characters',length.value,'bytes')
