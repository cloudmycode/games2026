import * as cc from '../../migration/Creator2D';
import Singleton from '../manager/Singleton';
import Utils from './Utils';

export default class AudioMgr extends Singleton {
    static readonly DEFAULT_VOLUME = 0.3;
    bgmVolume = AudioMgr.DEFAULT_VOLUME;
    sfxVolume = AudioMgr.DEFAULT_VOLUME;

    private bgmAudioID = -1;
    private bgmUrl = 'sound/zuma';
    private bgmRequest = 0;
    private effectIDs = new Map<string, number>();
    private lastEffectTime = new Map<string, number>();

    loadSounds(): void {
        const getVolume = (key: string) => {
            const saved = cc.sys.localStorage.getItem(key);
            const volume = saved === null ? AudioMgr.DEFAULT_VOLUME : Number(saved);
            return Number.isFinite(volume) ? Math.max(0, Math.min(volume, 1)) : AudioMgr.DEFAULT_VOLUME;
        };
        this.bgmVolume = getVolume('bgmVolume');
        this.sfxVolume = getVolume('sfxVolume');
    }

    async playBGM(url: string): Promise<void> {
        if (this.bgmUrl !== url) {
            this.bgmUrl = url;
            cc.audioEngine.stop(this.bgmAudioID);
            this.bgmAudioID = -1;
        }
        if (this.bgmVolume <= 0) return;
        if (this.bgmAudioID >= 0) {
            this.resumBGM();
            return;
        }

        const request = ++this.bgmRequest;
        try {
            const clip = await Utils.loadRes(url, cc.AudioClip) as cc.AudioClip;
            if (request === this.bgmRequest && this.bgmVolume > 0) {
                this.bgmAudioID = cc.audioEngine.play(clip, true, this.bgmVolume);
            }
        } catch (error) {
            cc.warn('Could not load background music', error);
        }
    }

    async playSFX(url: string): Promise<number | undefined> {
        if (this.sfxVolume <= 0) return;
        const time = Utils.getServerTime();
        if (time - (this.lastEffectTime.get(url) ?? -Infinity) < 300) return;
        this.lastEffectTime.set(url, time);
        try {
            const clip = await Utils.loadRes(url, cc.AudioClip) as cc.AudioClip;
            if (this.sfxVolume <= 0 || this.lastEffectTime.get(url) !== time) return;
            const id = cc.audioEngine.play(clip, false, this.sfxVolume);
            this.effectIDs.set(url, id);
            return id;
        } catch (error) {
            cc.warn('Could not load sound effect', error);
        }
    }

    stopSFX(idOrUrl: number | string): void {
        if (typeof idOrUrl === 'number') {
            cc.audioEngine.stop(idOrUrl);
        } else {
            cc.audioEngine.stop(this.effectIDs.get(idOrUrl) ?? -1);
            this.effectIDs.delete(idOrUrl);
            this.lastEffectTime.delete(idOrUrl);
        }
    }

    pauseBGM(): void {
        ++this.bgmRequest;
        cc.audioEngine.pause(this.bgmAudioID);
    }

    resumBGM(): void {
        if (this.bgmVolume > 0) cc.audioEngine.resume(this.bgmAudioID);
    }

    setBGMVolume(volume: number): void {
        this.bgmVolume = volume;
        cc.sys.localStorage.setItem('bgmVolume', String(volume));
        cc.audioEngine.setVolume(this.bgmAudioID, volume);
        if (volume <= 0) this.pauseBGM();
        else void this.playBGM(this.bgmUrl);
    }

    setSFXVolume(volume: number): void {
        this.sfxVolume = volume;
        cc.sys.localStorage.setItem('sfxVolume', String(volume));
        if (volume <= 0) {
            this.effectIDs.forEach(id => cc.audioEngine.stop(id));
            this.effectIDs.clear();
            this.lastEffectTime.clear();
        }
    }
}
