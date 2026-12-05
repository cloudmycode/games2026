import { Node, tween } from 'cc';

export class Shake {
    static start(node: Node, duration: number, strengthX: number, strengthY: number): void {
        const origin = node.position.clone();
        const progress = { elapsed: 0 };
        tween(progress)
            .to(duration, { elapsed: 1 }, {
                onUpdate: () => node.setPosition(
                    origin.x + (Math.random() * 2 - 1) * strengthX,
                    origin.y + (Math.random() * 2 - 1) * strengthY,
                    origin.z,
                ),
            })
            .call(() => node.setPosition(origin))
            .start();
    }
}
