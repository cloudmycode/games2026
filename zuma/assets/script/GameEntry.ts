import * as cc from "./migration/Creator2D";

import { Core } from "./core/Core";
import Model from "./core/manager/Model";
import { measureViewport, setSpriteCover } from './ui/PortraitLayout';


/**
 * 游戏入口
 */
const {ccclass, property} = cc._decorator;

@ccclass("GameEntry")
export default class GameEntry extends cc.Component {

    @property(cc.Node)
    container: cc.Node = null;

     onLoad()
     {
         if (cc.sys.isBrowser) {
             const viewport = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
             if (viewport && !viewport.content.includes('viewport-fit')) viewport.content += ',viewport-fit=cover';
             document.body.style.isolation = 'isolate';
             this.registerWebImageFallback();
         }
         Core.init(this.node)
         Model.loadData()     
         Core.soundManager.loadSounds()    
         Core.winManager.register(this.container)
         const background = this.node.getChildByName('bg');
         const sprite = background?.getComponent(cc.Sprite);
         if (sprite) {
             const widget = background.getComponent(cc.Widget);
             if (widget) widget.enabled = false;
             this.fitBackground = () => setSpriteCover(sprite, measureViewport());
             cc.view.on('canvas-resize', this.fitBackground, this);
             this.fitBackground();
         }
     }

    start () {
       
       
        Core.winManager.open('LoadingWin')
        
    }

    private fitBackground: (() => void) | undefined;

    private registerWebImageFallback(): void {
        const downloader = cc.assetManager.downloader;
        // The web build ships WebP and a standard image with the same native asset ID.
        downloader.register('.webp', (url, options, complete) => {
            const alternatives = ['.png', '.jpg'].map(ext => url.replace(/\.webp(?=[?#]|$)/i, ext));
            downloader.downloadDomImage(url, options, (webpError, image) => {
                if (!webpError) {
                    complete(null, image);
                    return;
                }
                const loadFallback = (index: number): void => {
                    const fallback = alternatives[index];
                    if (!fallback || fallback === url) {
                        complete(webpError);
                        return;
                    }
                    downloader.downloadDomImage(fallback, options, (error, recovered) => {
                        if (error) loadFallback(index + 1);
                        else {
                            console.info('Loaded image fallback', fallback);
                            complete(null, recovered);
                        }
                    });
                };
                loadFallback(0);
            });
        });
    }

    onDestroy(): void {
        if (this.fitBackground) cc.view.off('canvas-resize', this.fitBackground, this);
    }
}
