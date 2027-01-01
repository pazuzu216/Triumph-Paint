export function pixelAspect(f={}){
 return 16/15*(f.lace==='On'?2:1)/(f.mode==='High Res'?2:1);
}
export function screenFlags(f={}){
 return (f.standard==='NTSC'?0x11000:0x21000)|(f.mode==='High Res'?0x8000:0)|(f.lace==='On'?4:0);
}
