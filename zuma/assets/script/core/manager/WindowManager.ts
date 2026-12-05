import { instantiate, isValid, Node, Prefab, resources, Widget } from 'cc';
import GameConst from '../common/GameConst';

type WindowName = keyof typeof GameConst.WinPath;

interface WindowEntry {
    node?: Node;
}

export default class WindowManager {
    private windowContainer: Node;
    private readonly windows = new Map<string, WindowEntry>();

    register(container: Node): void {
        this.windowContainer = container;
    }

    preload(name: WindowName): void {
        const path = GameConst.WinPath[name];
        if (!resources.get(path, Prefab)) resources.load(path, Prefab, () => {});
    }

    open(name: WindowName, closeOther = false, onOpened?: (opened: boolean) => void): void {
        if (this.isShow(name)) {
            onOpened?.(false);
            return;
        }

        const entry: WindowEntry = {};
        this.windows.set(name, entry);
        const path = GameConst.WinPath[name];
        resources.load(path, Prefab, (error, prefab) => {
            if (this.windows.get(name) !== entry) {
                onOpened?.(false);
                return;
            }
            if (error || !isValid(this.windowContainer, true)) {
                this.windows.delete(name);
                if (error) console.error('Failed to load window', path, error);
                onOpened?.(false);
                return;
            }

            const win = instantiate(prefab);
            entry.node = win;
            win.name = name;
            win.setPosition(0, 0, 0);
            this.windowContainer.addChild(win);
            win.getComponent(Widget)?.updateAlignment();

            if (closeOther) this.closeWindows(name);
            onOpened?.(true);
        });
    }

    removeWin(name: string): void {
        const win = this.getWin(name);
        this.windows.delete(name);
        if (win) {
            win.removeFromParent();
            win.destroy();
        }
    }

    removeAll(): void {
        this.closeWindows();
    }

    isShow(name: string): boolean {
        return this.windows.has(name);
    }

    getWin(name: string): Node | undefined {
        return this.windows.get(name)?.node;
    }

    private closeWindows(except?: WindowName): void {
        for (const name of this.windows.keys()) {
            if (name !== except) this.removeWin(name);
        }
    }
}
