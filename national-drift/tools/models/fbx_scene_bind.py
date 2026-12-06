"""Read FBX object transforms used to recover Unity mesh-local bind coordinates."""
from pathlib import Path
import struct

def read_fbx(path):
    data=Path(path).read_bytes()
    if not data.startswith(b'Kaydara FBX Binary'):raise ValueError('Expected binary FBX')
    wide=struct.unpack_from('<I',data,23)[0]>=7500;header=25 if wide else 13
    def prop(pos):
        kind=chr(data[pos]);pos+=1
        if kind in 'YCIFDL':
            fmt={'Y':'h','C':'?','I':'i','F':'f','D':'d','L':'q'}[kind];size=struct.calcsize(fmt)
            return struct.unpack_from('<'+fmt,data,pos)[0],pos+size
        if kind in 'SR':
            size=struct.unpack_from('<I',data,pos)[0];pos+=4;value=data[pos:pos+size]
            return value.decode('utf8',errors='replace')if kind=='S'else None,pos+size
        if kind in 'fdlibc':
            count,encoding,size=struct.unpack_from('<III',data,pos)
            return None,pos+12+size
        raise ValueError(kind)
    def node(pos):
        end,count,propbytes=struct.unpack_from('<QQQ'if wide else '<III',data,pos);length=data[pos+header-1]
        if not end:return None,pos+header
        name=data[pos+header:pos+header+length].decode('utf8',errors='replace');pos+=header+length;values=[]
        for _ in range(count):value,pos=prop(pos);values.append(value)
        children=[]
        while pos+header<=end:
            child,nextpos=node(pos)
            if child is None:break
            children.append(child);pos=nextpos
        return (name,values,children),end
    result=[];pos=27
    while pos+header<len(data):
        value,pos=node(pos)
        if value is None:break
        result.append(value)
    return result

def properties(node):
    result={}
    for block in node[2]:
        if block[0]=='Properties70':
            for p in block[2]:
                if p[0]=='P':result[p[1][0]]=p[1][4:]
    return result

if __name__=='__main__':
    import sys
    nodes=read_fbx(sys.argv[1]);objects=next(n for n in nodes if n[0]=='Objects')
    print('GLOBALS',properties(next(n for n in nodes if n[0]=='GlobalSettings')))
    for model in objects[2]:
        if model[0]=='Model':print(model[1],[(n[0],len(n[2]),n[1][:2])for n in model[2]],properties(model))
