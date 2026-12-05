import { EffectManager } from './../../framework/effectManager';
import { GameManager } from './../../fight/gameManager';

import { _decorator, Component, SpriteComponent, LabelComponent, Color, ButtonComponent, SpriteFrame } from 'cc';
import { playerData } from '../../framework/playerData';
import { resourceUtil } from '../../framework/resourceUtil';
import { AudioManager } from '../../framework/audioManager';
import { constant } from '../../framework/constant';
import { skillText } from '../../framework/localization';
const { ccclass, property } = _decorator;

@ccclass('ShopItem')
export class ShopItem extends Component {
    @property(SpriteComponent)
    public spSkillIcon: SpriteComponent = null!;
    
    @property(LabelComponent)
    public lbName: LabelComponent = null!;

    @property(LabelComponent)
    public lbDesc: LabelComponent = null!;

    @property(LabelComponent)
    public lbGold: LabelComponent = null!;

    @property(ButtonComponent)
    public btnCom: ButtonComponent = null!;

    @property(SpriteComponent)
    public spPrice: SpriteComponent = null!;

    @property(SpriteComponent)
    public spCoin: SpriteComponent = null!;

    @property(SpriteFrame)
    public sfAffordablePrice: SpriteFrame = null!;

    @property(SpriteFrame)
    public sfUnaffordablePrice: SpriteFrame = null!;

    private _callback: Function = null!;
    private _itemInfo: any = null!;
    private _colorUnaffordable: Color = new Color(198, 187, 167, 255);
    private _colorAffordable: Color = new Color(49, 29, 15, 255);
    private _isMoneyEnough: boolean = false;//是否有足够的钱购买技能 

    start () {
        // [3]
    }

    public init (itemInfo: any, callback: Function) {
        this._itemInfo = itemInfo;
        this._callback = callback;

        const localized = skillText(itemInfo);
        this.lbName.string = localized.name;
        this.lbDesc.string = localized.desc;
        this.lbGold.string = itemInfo.price;
        
        this._isMoneyEnough = playerData.instance.playerInfo.gold >= itemInfo.price;
        this.btnCom.interactable = this._isMoneyEnough;
        this.spPrice.spriteFrame = this._isMoneyEnough ? this.sfAffordablePrice : this.sfUnaffordablePrice;
        this.spCoin.grayscale = !this._isMoneyEnough;
        this.lbGold.color = this._isMoneyEnough ? this._colorAffordable : this._colorUnaffordable;

        resourceUtil.setSpriteFrame(`texture/skillIcon/${itemInfo.icon}`, this.spSkillIcon, (err: any)=>{});
    }

    public onBtnItemClick () {
        AudioManager.instance.playSound(constant.SOUND.SELL);

        if (this._isMoneyEnough) {
            this._callback && this._callback();
            playerData.instance.addPlayerSkill(this._itemInfo);
            GameManager.addGold(-this._itemInfo.price);

            EffectManager.instance.playEffect(GameManager.ndPlayer, "levelUp/levelUp");
        }
    }
}
