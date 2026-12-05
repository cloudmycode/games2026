import * as cc from "../../migration/Creator2D";

const wx = window["wx"] || window["tt"] || window["qq"];
export default class WXTTUtils  {
    static bannerAd: any = null;
    static videoAd: any = null;
    static interstitialAd: any = null;
    static gridAd: any = null
    //格子广告是否加载成功
    static gridAdLoaded: boolean = true;


    static BANNER_ID: string = "adunit-f777ae76a45cca9a"
    static VIDEO_ID: string = "adunit-e3c4976754471669"
    static CHAPIN_ID: string = "adunit-958f286c4015496c"
    static GRID_ID: string = "adunit-06bd2722e59aee1f"


    public static share(callback = null) {
        if (cc.sys.platform == cc.sys.Platform.WECHAT_GAME) {
            wx.shareAppMessage({
                title: '经典祖玛游戏，快来一起进入神秘的世界！',
                imageUrl: 'icon.png',
                success: () => {
                    if (callback) {
                        callback()
                    }
                },
                fail: () => {

                }
            })
        }
    }
    static onShow(callback) {
        if (cc.sys.platform == cc.sys.Platform.WECHAT_GAME) {
            wx.onShow(function () {
                if (callback) {
                    callback();
                }
            })
        }
    }
    static showShareMenu(): void {
        if (cc.sys.platform == cc.sys.Platform.WECHAT_GAME) {
            wx.showShareMenu({
                withShareTicket: true
            })
            wx.onShareAppMessage(function () {
                return {
                    title: '经典祖玛游戏，快来一起进入神秘的世界！',
                    imageUrl: 'icon.png'
                }
            })
        }
    }
    static jump(appid): void {
        if (cc.sys.platform == cc.sys.Platform.WECHAT_GAME) {
            wx.navigateToMiniProgram({
                appId: appid,
                path: '',
                extraData: null,
                envVersion: 'release',
                success(res) {
                    console.log('跳转成功');
                }
            })
        }
    }
    static showTip(value: string) {
        if (cc.sys.platform == cc.sys.Platform.WECHAT_GAME) {
            wx.showToast({ title: value, icon: 'none', duration: 1500 })
        }
    }
    static destroyBanner(): void {
        if (WXTTUtils.bannerAd != null) {           
            WXTTUtils.bannerAd.destroy()
            WXTTUtils.bannerAd = null;
        }
    }
   
    static showBanner(): void {
        if (cc.sys.platform == cc.sys.Platform.WECHAT_GAME) {
            
            var isIPX = false;
            wx.getSystemInfo({
                success: function (res) {
                    if (res.model.search('iPhone X') != -1) {
                        isIPX = true
                       
                    }
                }
            })
            let offsetY = 0;
            if (isIPX) {
                offsetY = -30
                //  return
            }
            
            
            let winSize = wx.getSystemInfoSync();
            let bannerHeight = 80;
            let bannerWidth = 300;
            let bannerAd = wx.createBannerAd({
                adUnitId: WXTTUtils.BANNER_ID,adIntervals:30,               
                style: {
                    left: (winSize.windowWidth-bannerWidth)>>1,
                    top: winSize.windowHeight - bannerHeight + offsetY,
                    width: bannerWidth
                }
            })
            WXTTUtils.bannerAd = bannerAd;
            WXTTUtils.bannerAd.show();
            //微信缩放后得到banner的真实高度，从新设置banner的top 属性
            bannerAd.onResize(res => {
                bannerAd.style.top = winSize.windowHeight - bannerAd.style.realHeight + offsetY;
            })

            // bannerAd.onError(err => {
            //     // 进行适当的提示
            //     console.log("banner显示", err);
            // })
        }
    }
    static initInterstitialAd() {
        if (cc.sys.platform == cc.sys.Platform.WECHAT_GAME) {

            if (wx.createInterstitialAd) {
                WXTTUtils.interstitialAd = wx.createInterstitialAd({ adUnitId: WXTTUtils.CHAPIN_ID })
                WXTTUtils.interstitialAd.onLoad(() => {
                    console.log('插屏初始化成功')
                })
                WXTTUtils.interstitialAd.onError((err) => {
                    console.log('interstitialAd onError event emit', err)
                })
                WXTTUtils.interstitialAd.onClose((res) => {
                    console.log('interstitialAd onClose event emit', res)
                })

            }
        }
    }
    static showInterstitialAd() {
        if (WXTTUtils.interstitialAd) {
            console.log('显示插屏广告')
            WXTTUtils.interstitialAd.show().catch((err) => {
                console.error("插屏显示错误", err)
            })
        }

    }
    static initGridAd() {
        if (cc.sys.platform == cc.sys.Platform.WECHAT_GAME) {
            let winSize = wx.getSystemInfoSync();
            if (wx.createGridAd) {
                let gridAd = wx.createGridAd({
                    adUnitId: WXTTUtils.GRID_ID,
                    gridCount: 5,
                    style: {
                        left: (winSize.windowWidth - 300) * 0.5,
                        top:  winSize.windowHeight-80,
                        width: 300,
                        opacity: 0.9
                    }
                })
                gridAd.onError((err) => {
                    console.log('格子广告初始化错误', err);
                    if (err['errCode'] >= 1000 && err['errCode'] <= 1008) {
                        WXTTUtils.gridAdLoaded = false;
                    }
                });
                WXTTUtils.gridAd = gridAd;

            }
        }


    }
    static showGridAd() {
        if (WXTTUtils.gridAd) {
            WXTTUtils.gridAd.show().catch((err) => {
                console.error('格子广告显示错误', err)
            })
        }
    }
    static destroyGrid(): void {
        if (WXTTUtils.gridAd != null) {
            WXTTUtils.gridAd.destroy()
            WXTTUtils.gridAd = null;
        }
    }
    static videoCall:Function=null
    static showVideo(call:Function): void {
        WXTTUtils.videoCall=call
        WXTTUtils.videoAd.show()
            .catch(() => {
                WXTTUtils.videoAd.load()
                    .then(() => WXTTUtils.videoAd.show())
                    .catch(err => {
                        console.log('激励视频 广告显示失败', err)
                        WXTTUtils.showTip('暂无视频可用！')

                        
                    })
            })
    }
    static initVideo(): void {

        if (cc.sys.platform == cc.sys.Platform.WECHAT_GAME) {
            if (WXTTUtils.videoAd != null) {
                return;
            }

            let videoAd = wx.createRewardedVideoAd({ adUnitId: WXTTUtils.VIDEO_ID })
            WXTTUtils.videoAd = videoAd

            videoAd.onLoad(() => {
                console.log('激励视频 广告加载成功')
            })

            videoAd.onError(err => {
                console.log(err)
               WXTTUtils.videoCall&&WXTTUtils.videoCall(0)
            })

            videoAd.onClose(res => {
                // 用户点击了【关闭广告】按钮
                // 小于 2.1.0 的基础库版本，res 是一个 undefined
                if (res && res.isEnded || res === undefined) {

                    WXTTUtils.videoCall&&WXTTUtils.videoCall(1)
                }
                else {
                    // 播放中途退出，不下发游戏奖励
                    WXTTUtils.videoCall&&WXTTUtils.videoCall(0)
                }

            });




        }
    }
    // update (dt) {}
}
