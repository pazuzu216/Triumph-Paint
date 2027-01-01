import Input from "../ui/input.js";
import ImageFile from "../image.js";
import EventBus from "../util/eventbus.js";
import {COMMAND, EVENT, ANIMATION} from "../enum.js";
import Animator from "../util/animator.js";
import ToolOptions from "../ui/components/toolOptions.js";
import Palette from "../ui/palette.js";

let Text = (()=>{
    let me = {};
    let currentText = {};
    let cursorOn;
    let isActive ;

    let fonts = [
        {name:"Arial"},
        {name:"Courier New"},
        {name:"Georgia"},
        {name:"GillSans-UltraBold"},
        {name:"Times New Roman"},
        {name:"Topaz Serif", url:"_font/amiga-topaz.otf"},
        {name:"Verdana"}, {name:"IV Bitmap"}
    ]

    const localFonts=new Map();
    me.fontSizes=name=>[...(localFonts.get(name)?.keys()||[])].sort((a,b)=>a-b);
    me.nativeSize=name=>me.fontSizes(name)[0];
    me.addDiskFont=(name,font)=>{
        if(!localFonts.has(name))localFonts.set(name,new Map());
        localFonts.get(name).set(font.height,font);
    };
    const disk=style=>localFonts.get(style.name)?.get(Number(style.size)||me.nativeSize(style.name))||localFonts.get(style.name)?.get(me.nativeSize(style.name));
    // see https://github.com/smugpie/amiga-bitmap-font-tools

    // TODO: implement bitmap fonts
    // https://github.com/ianhan/BitmapFonts
    // https://www.spriters-resource.com/amiga_amiga_cd32/gods/sheet/111137/

    me.start=async (touchData)=>{
        if (isActive) me.stop();
        Input.setActiveKeyHandler(keyHandler);
        currentText.layerIndex = ImageFile.addLayer(ImageFile.getActiveLayerIndex()+1,"Text");
        ImageFile.activateLayer(currentText.layerIndex);
        currentText.layer = ImageFile.getLayer(currentText.layerIndex);
        currentText.ctx = currentText.layer.getContext();
        // text is rendered into the layer's own canvas -> layer-local coordinates
        const pos=document.body.classList.contains('classic')&&me.snap?.(touchData);
        currentText.x = pos?.x??touchData.layerX;
        currentText.y = pos?.y??touchData.layerY;
        currentText.text = "";
        currentText.fontSize = ToolOptions.getFontSize();
        currentText.ctx.font = currentText.fontSize + "px " + ToolOptions.getFont();
        currentText.color = Palette.getDrawColor();
        cursorOn = true;
        isActive = true;
        if(document.body.classList.contains('classic'))captureText();
        let font = fonts.find(f=>f.name === ToolOptions.getFont());
        await loadFont(font);
        if(!isActive)return;
        drawText();
        Animator.start(ANIMATION.TEXT,()=>{
            cursorOn = !cursorOn;
            drawText();
        },2);
    }

    me.stop=(commit)=>{
        currentText.field?.remove();
        Input.setActiveKeyHandler(null);
        Animator.stop(ANIMATION.TEXT);
        currentText.text = currentText.text || "";
        if (currentText.text.length === 0 && currentText.layerIndex){
            ImageFile.removeLayer(currentText.layerIndex);
        }else{
            currentText.layer.clear();
            cursorOn = false;
            drawText();
        }
        currentText = {};
        isActive = false;
        if (commit) EventBus.trigger(COMMAND.DRAW);
    }

    me.isEditing = ()=>!!isActive;
    me.getFonts = ()=>{
        return fonts.map(f=>f.name).concat([...localFonts.keys()]);
    }

    function loadFont(font){
        return new Promise((next)=>{
            if (font && font.url && !font.loaded){
                const fontFace = new FontFace(font.name, 'url('+font.url+')');
                fontFace.load().then(loadedFont=>{
                    document.fonts.add(loadedFont);
                    font.loaded = true;
                    console.log("Font " + font.name + " loaded");
                    next();
                }).catch(err=>{
                    console.error("Error loading font " + font.name,err);
                    next();
                });
            }else{
                next();
            }
        });
    }

    // Native input preserves keyboard layout, dead keys, composition and text paste.
    function captureText(){
        const field=document.createElement('textarea');
        field.setAttribute('aria-label','Canvas text');
        field.style.cssText='position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;pointer-events:none';
        field.oninput=()=>{
            if(currentText.field!==field)return;
            currentText.text=field.value;drawText();
        };
        field.onkeydown=e=>{
            if(e.key==='Escape'&&!e.isComposing){e.preventDefault();me.stop(true)}
        };
        document.body.append(field);
        currentText.field=field;
        field.focus({preventScroll:true});
    }

    function keyHandler(code,key,event){
        if(event&&currentText.field&&code!=='escape')currentText.field.focus({preventScroll:true});
        if(event&&(event.metaKey||event.ctrlKey&&!event.getModifierState('AltGraph')&&!event.altKey))return false;
        switch (code){
            case "enter":
                if(document.body.classList.contains("classic")){currentText.text+="\n";drawText();return true;}
            case "escape":
                me.stop(true);
                break;
            case "backspace":
                currentText.text = currentText.text.slice(0,-1);
                drawText();
                return true;
            default:
                if (key.length > 1) return false;
                let char=key;
                if (!event && Input.isMetaDown()) char = char.toUpperCase();
                currentText.text += char;
                drawText();
                return true;
        }
    }

    me.render=(ctx,text,x,y,v)=>{
        if(localFonts.has(v.name))return disk(v).draw(ctx,text,x,y,v);
        const bitmap=v.name==='IV Bitmap';
        ctx.font=(v.Italic==='On'?'italic ':'')+(v.Bold==='On'?'bold ':'')+v.size+'px '+(bitmap?'IV':v.name);
        const width=Math.ceil(ctx.measureText(text).width);
        if(bitmap&&width){
            const pad=document.createElement('canvas');pad.width=width+Number(v.size);pad.height=2*v.size;
            const d=pad.getContext('2d');d.font=ctx.font;d.fillStyle=ctx.fillStyle;d.fillText(text,0,v.size);
            const img=d.getImageData(0,0,pad.width,pad.height);
            for(let i=3;i<img.data.length;i+=4)img.data[i]=img.data[i]>=128?255:0;
            d.putImageData(img,0,0);ctx.drawImage(pad,x,y-v.size);
        }else ctx.fillText(text,x,y);
        if(v.Underline==='On')ctx.fillRect(x,y+1,width,1);
    };
    function drawText(){
        if(currentText.field&&currentText.field.value!==currentText.text)currentText.field.value=currentText.text;
        currentText.layer.clear();
        currentText.ctx.fillStyle = currentText.color;
        const {ctx,x,fontSize}=currentText,style={...me.style,name:ToolOptions.getFont(),size:fontSize};
        const measure=t=>disk(style)?.draw(null,t,0,0,style)??ctx.measureText(t).width;
        let y=currentText.y,line="";
        me.render(ctx,"",x,y,style);
        for(const ch of currentText.text){
            if(ch==="\n"||(line&&document.body.classList.contains("classic")&&measure(line+ch)+x>ctx.canvas.width)){
                me.render(ctx,line,x,y,style);line="";y+=Number(fontSize)+1;
            }
            if(ch!=="\n")line+=ch;
        }
        me.render(ctx,line,x,y,style);
        if(document.body.classList.contains('classic'))me.follow?.(x+Math.ceil(measure(line)),y);
        if (cursorOn){
            let w = Math.ceil(measure(line));
            currentText.ctx.beginPath();
            currentText.ctx.strokeStyle = currentText.color;
            currentText.ctx.lineWidth = 2;
            currentText.ctx.moveTo(currentText.x + w,y-currentText.fontSize+2);
            currentText.ctx.lineTo(currentText.x + w,y+1);
            currentText.ctx.stroke();
        }
        EventBus.trigger(EVENT.layerContentChanged);
    }

    EventBus.on(EVENT.toolChanged,()=>{
        if (isActive) me.stop();
    });

    EventBus.on(EVENT.fontStyleChanged,async font=>{
       if (isActive && currentText.ctx){
           let f = fonts.find(f=>f.name === font.name);
           await loadFont(f);
           currentText.ctx.font = font.size + "px " + font.name;
           currentText.fontSize = font.size;
           drawText();
       }
    });

    EventBus.on(EVENT.drawColorChanged,()=>{
        if (isActive){
            currentText.color = Palette.getDrawColor();
            drawText();
        }
    });


    return me;
})();

export default Text;