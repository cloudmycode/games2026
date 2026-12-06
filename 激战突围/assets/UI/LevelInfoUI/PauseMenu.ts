import { _decorator, Component, Node, UITransform, Graphics, Color, Label, Widget, BlockInputEvents, game, Game, input, Input, EventKeyboard, KeyCode, view } from 'cc';
import { GlobalTmpData } from '../../Init/Config/GlobalTmpData';
import EventManager from '../../Init/Managers/EventManager';
import { EventTypes } from '../../Init/Managers/EventTypes';
import { Language } from '../../Init/Language';
import { UISystem } from '../../Init/SystemUI/UISystem';
import { UIEnum } from '../../Init/SystemUI/UIEnum';
const { ccclass } = _decorator;

/** Pauses the existing game simulation while leaving menu input/rendering alive. */
@ccclass('PauseMenu')
export class PauseMenu extends Component {
    private pauseButton: Node;
    private overlay: Node;
    private shade: Graphics;
    private levelLabel: Label;
    private onVisibilityChange = () => { if (document.hidden) this.pause(); };
    private onWindowBlur = () => this.pause();

    onLoad() {
        this.createButton();
        this.createMenu();
        EventManager.on(EventTypes.GameEvents.GameRun, this.onRun, this);
        EventManager.on(EventTypes.GameEvents.GameOver, this.onOver, this);
        game.on(Game.EVENT_HIDE, this.onHidden, this);
        input.on(Input.EventType.KEY_DOWN, this.onKey, this);
        view.on('canvas-resize', this.fitOverlay, this);
        if (typeof document !== 'undefined') document.addEventListener('visibilitychange', this.onVisibilityChange);
        if (typeof window !== 'undefined') window.addEventListener('blur', this.onWindowBlur);
    }

    onEnable() { if (this.pauseButton) this.pauseButton.active = GlobalTmpData.Game.isGameRun && !GlobalTmpData.Game.isGameOver; }

    onDisable() {
        if (this.overlay) this.overlay.active = false;
        GlobalTmpData.Game.userPaused = false;
    }

    onDestroy() {
        EventManager.off(EventTypes.GameEvents.GameRun, this.onRun, this);
        EventManager.off(EventTypes.GameEvents.GameOver, this.onOver, this);
        game.off(Game.EVENT_HIDE, this.onHidden, this);
        input.off(Input.EventType.KEY_DOWN, this.onKey, this);
        view.off('canvas-resize', this.fitOverlay, this);
        if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', this.onVisibilityChange);
        if (typeof window !== 'undefined') window.removeEventListener('blur', this.onWindowBlur);
    }

    private nodeAt(parent: Node, name: string, width: number, height: number, x = 0, y = 0) {
        const n = new Node(name); n.layer = parent.layer; n.parent = parent; n.setPosition(x, y);
        n.addComponent(UITransform).setContentSize(width, height); return n;
    }

    private plate(n: Node, width: number, height: number, fill: string, radius = 18) {
        const g = n.addComponent(Graphics); g.fillColor = new Color().fromHEX(fill);
        g.roundRect(-width / 2, -height / 2, width, height, radius); g.fill(); return g;
    }

    private text(parent: Node, name: string, text: string, width: number, height: number, size: number, y: number, color: string) {
        const n = this.nodeAt(parent, name, width, height, 0, y), l = n.addComponent(Label);
        l.string = text; l.fontSize = size; l.lineHeight = size * 1.25; l.isBold = true;
        l.color = new Color().fromHEX(color); l.overflow = Label.Overflow.SHRINK; return l;
    }

    private createButton() {
        const n = this.nodeAt(this.node, 'PauseButton', 88, 88); this.pauseButton = n;
        const w = n.addComponent(Widget); w.isAlignTop = w.isAlignRight = true; w.top = 24; w.right = 24; w.updateAlignment();
        const g = this.plate(n, 88, 88, '#112b47ee', 22);
        g.fillColor = new Color(255, 249, 232, 255); g.roundRect(-18, -20, 12, 40, 3); g.roundRect(6, -20, 12, 40, 3); g.fill();
        n.on(Node.EventType.TOUCH_START, e => { e.propagationStopped = true; });
        n.on(Node.EventType.TOUCH_END, e => { e.propagationStopped = true; this.pause(); });
        n.active = false;
    }

    private createMenu() {
        this.overlay = this.nodeAt(this.node, 'PauseOverlay', 720, 1600);
        this.overlay.addComponent(BlockInputEvents);
        this.shade = this.overlay.addComponent(Graphics);
        const card = this.nodeAt(this.overlay, 'PauseCard', 608, 530);
        this.plate(card, 608, 530, '#102840', 32);
        const accent = this.nodeAt(card, 'Accent', 60, 8, 0, 203); this.plate(accent, 60, 8, '#ffce42', 4);
        this.text(card, 'PauseTitle', '游戏已暂停', 540, 80, 48, 130, '#fff9e8');
        this.text(card, 'PauseDescription', '休息一下，准备好再继续。', 540, 50, 24, 65, '#a5bbce');
        this.levelLabel = this.text(card, 'PauseLevel', '', 540, 40, 22, 12, '#ffce42');
        this.menuButton(card, 'ResumeButton', '继续战斗', -67, '#ffce42', '#102840', () => this.resume());
        this.menuButton(card, 'LobbyButton', '返回大厅', -163, '#24445e', '#fff9e8', () => this.returnHome());
        this.text(card, 'LobbyHint', '返回大厅将重新开始本关', 550, 32, 18, -230, '#9fb3c8');
        this.text(this.overlay, 'PauseHint', '战斗已冻结，准备好后继续', 640, 56, 23, -310, '#d4e1ed');
        this.overlay.active = false;
    }

    private menuButton(parent: Node, name: string, text: string, y: number, fill: string, color: string, click: () => void) {
        const n = this.nodeAt(parent, name, 500, 84, 0, y); this.plate(n, 500, 84, fill, 18);
        this.text(n, 'Label', text, 472, 70, 29, 0, color);
        n.on(Node.EventType.TOUCH_START, e => { e.propagationStopped = true; });
        n.on(Node.EventType.TOUCH_END, e => { e.propagationStopped = true; click(); });
    }

    private fitOverlay() {
        if (!this.overlay) return;
        const size = view.getVisibleSize();
        this.overlay.getComponent(UITransform).setContentSize(size.width, size.height);
        this.shade.clear(); this.shade.fillColor = new Color(4, 13, 26, 205);
        this.shade.rect(-size.width / 2, -size.height / 2, size.width, size.height); this.shade.fill();
        this.pauseButton.getComponent(Widget).updateAlignment();
    }

    public pause() {
        if (!this.node.activeInHierarchy || !GlobalTmpData.Game.isGameRun || GlobalTmpData.Game.isGameOver || GlobalTmpData.Game.userPaused) return;
        // An existing gameplay/ad modal owns its own pause; do not replace it.
        if (GlobalTmpData.Game.isPause) return;
        GlobalTmpData.Game.userPaused = true;
        EventManager.emit(EventTypes.GameEvents.GamePause);
        EventManager.emit(EventTypes.TouchEvents.SetTouchEnable, false);
        this.overlay.active = true; this.overlay.setSiblingIndex(this.node.children.length - 1);
        this.pauseButton.active = false; this.fitOverlay();
        const currentLevel = this.node.getComponent('LevelInfoUI') as any;
        this.levelLabel.string = '第 ' + currentLevel.lvLabel.string + ' 关';
        Language.apply(this.overlay);
    }

    public resume() {
        if (!GlobalTmpData.Game.userPaused) return;
        GlobalTmpData.Game.userPaused = false; this.overlay.active = false; this.pauseButton.active = true;
        EventManager.emit(EventTypes.GameEvents.GameResume);
        EventManager.emit(EventTypes.TouchEvents.SetTouchEnable, true);
    }

    private returnHome() {
        GlobalTmpData.Game.userPaused = false;
        this.overlay.active = false;
        UISystem.hideUI(UIEnum.LevelController);
        EventManager.emit(EventTypes.GameEvents.SetLevelManagerEnable, false);
        EventManager.emit(EventTypes.GameEvents.GameResume);
        UISystem.hideUI(UIEnum.LevelInfoUI);
        UISystem.showUI(UIEnum.HomeUI);
    }

    private onRun() { this.pauseButton.active = true; }
    private onOver() { this.overlay.active = false; this.pauseButton.active = false; GlobalTmpData.Game.userPaused = false; }
    private onHidden() { this.pause(); }
    private onKey(e: EventKeyboard) {
        if (e.keyCode !== KeyCode.ESCAPE) return;
        if (GlobalTmpData.Game.userPaused) this.resume(); else this.pause();
    }
}

