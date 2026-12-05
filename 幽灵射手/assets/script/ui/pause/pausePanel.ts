import { clientEvent } from './../../framework/clientEvent';
import { constant } from './../../framework/constant';
import { GameManager } from './../../fight/gameManager';
import { uiManager } from './../../framework/uiManager';
import { SkillList } from './skillList';
import { _decorator, Component, Node, SpriteComponent, LabelComponent, SpriteFrame } from 'cc';
import { AudioManager } from '../../framework/audioManager';
import { resourceUtil } from '../../framework/resourceUtil';
import { playerData } from '../../framework/playerData';
import { skillText, text } from '../../framework/localization';
const { ccclass, property } = _decorator;

@ccclass('PausePanel')
export class PausePanel extends Component {
    @property(SpriteComponent)
    public spSkillIcon: SpriteComponent = null!;

    @property(LabelComponent)
    public lbSkillName: LabelComponent = null!;

    @property(LabelComponent)
    public lbSkillDesc: LabelComponent = null!;

    @property(Node)
    public ndSkillList: Node = null!;

    @property(SpriteFrame)
    public sfMusicOn: SpriteFrame = null!;

    @property(SpriteFrame)
    public sfMusicOff: SpriteFrame = null!;

    @property(SpriteComponent)
    public spBtnSound: SpriteComponent = null!;

    @property(LabelComponent)
    public lbBtnSound: LabelComponent = null!;

    @property(Node)
    public ndSkillItem: Node = null!;

    @property(Node)
    public ndNoSkills: Node = null!;

    private _isMusicOpen: boolean = false;

    start () {
        // [3]
    }

    show () {
        let arrSkill = playerData.instance.playerInfo.arrSkill;
        if (this.ndNoSkills) {
            this.ndNoSkills.active = !arrSkill.length;
        }

        if (!arrSkill.length) {
            this.ndSkillItem.active = false;
            this.ndSkillList.active = false;
        } else {
            this.ndSkillItem.active = true;
            this.ndSkillList.active = true;

            let scriptSkillList = this.ndSkillList.getComponent(SkillList) as SkillList;

            scriptSkillList.init((itemInfo: any)=>{
                const localized = skillText(itemInfo);
                this.lbSkillName.string = localized.name;
                this.lbSkillDesc.string = localized.desc;
                resourceUtil.setSpriteFrame(`texture/skillIcon/${itemInfo.icon}`, this.spSkillIcon, (err: any)=>{});
            });
        }

        this._isMusicOpen = AudioManager.instance.getAudioSetting(true);
        this.changeState();
    }

    public changeState () {
        this.spBtnSound.spriteFrame = this._isMusicOpen ? this.sfMusicOn : this.sfMusicOff;
        if (this.lbBtnSound) {
            this.lbBtnSound.string = text(this._isMusicOpen ? 'soundOn' : 'soundOff');
        }
    }

    public onBtnSoundClick () {
        AudioManager.instance.playSound(constant.SOUND.CLICK);

        this._isMusicOpen = !this._isMusicOpen;
        this.changeState();

        if (this._isMusicOpen) {
            AudioManager.instance.openMusic();
            AudioManager.instance.openSound();
        } else {
            AudioManager.instance.closeMusic();
            AudioManager.instance.closeSound();
        }
    }

    public onBtnHomeClick () {
        AudioManager.instance.playSound(constant.SOUND.CLICK);

        uiManager.instance.showDialog("back/backPanel", [()=>{
            uiManager.instance.hideDialog("fight/fightPanel");
            uiManager.instance.hideDialog("pause/pausePanel");
            GameManager.isGameOver = true;
            clientEvent.dispatchEvent(constant.EVENT_TYPE.RECYCLE_ALL);
            uiManager.instance.showDialog("home/homePanel");
        }], ()=>{}, constant.PRIORITY.WAITING);
    }

    public onBtnPlayClick () {
        AudioManager.instance.playSound(constant.SOUND.CLICK);

        uiManager.instance.hideDialog("pause/pausePanel");
        GameManager.isGamePause = false;
    }

    // update (deltaTime: number) {
    //     // [4]
    // }
}
