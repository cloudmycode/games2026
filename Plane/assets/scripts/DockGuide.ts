import { Graphics, Node, UIOpacity, UITransform } from 'cc';
import { beltPoint, beltTop, loadingDistance } from './BeltRoute';
import {
    carPath, deckPaths, driveProgress, laneSpacing, laneY, mergeCurve, mergeEnd, queueCarLength, queueCurve,
    queuePitch, rampTurn, roadCarLength,
} from './CarRoute';
import {
    berthTrack, berthX, box, capacitySignal, car, color, conveyorDeck, conveyorLights, deckCarLength, deckLaneX, deckSlot,
    departureProgress, line, paintDepartureWake, queueRoads, queueTunnel, rampY, ship, shipScaleX, shipScaleY, shipY, water,
} from './DockArt';
import type { Cargo } from './DockRules';

const ramp = loadingDistance(1, rampY - rampTurn);
const turn = beltPoint(ramp);
const dispatch = carPath(queueCurve(laneSpacing), mergeCurve);
const approachFraction = carPath(queueCurve(laneSpacing)).length / dispatch.length;
const parking = deckPaths(turn.x, turn.y, berthX[1], rampY, deckLaneX, deckSlot(2, 1), shipScaleX, shipScaleY);
const tapAt = 1.18;
const mergedAt = 2.43;
const rampAt = 3.48;
const guideBeltSpeed = (ramp - mergeEnd) / (rampAt - mergedAt);
const reverseAt = 4.43;
const parkedAt = 5.14;
const sailAt = 5.61;
const guideDepartureTime = 1.45;
const guideDepartureY = beltTop + 156;
const loopTime = 7.85;

function art(parent: Node, name: string): Graphics {
    const node = new Node(name);
    node.layer = parent.layer;
    parent.addChild(node);
    node.addComponent(UITransform).setContentSize(1, 1);
    return node.addComponent(Graphics);
}

function ferry(parent: Node, kind: Cargo, berth: number, loaded: number): Node {
    const body = art(parent, 'Guide ferry');
    body.node.setPosition(berthX[berth], shipY);
    body.node.setScale(shipScaleX, shipScaleY, 1);
    ship(body, kind, loaded, 2, Math.sign(berthX[berth]));
    return body.node;
}

function show(node: UIOpacity, amount: number): void {
    node.opacity = Math.round(255 * Math.max(0, Math.min(amount, 1)));
}

export function guidePreview(parent: Node): (dt: number) => void {
    const shore = art(parent, 'Guide harbor');
    box(shore, 0, 6, 653, 767, 104, '#48B7D2');
    box(shore, 0, -443, 1040, 163, 21, '#D6A46B');
    box(shore, 0, -364, 1040, 8, 4, '#F1D6A1');
    water(shore);
    ferry(parent, 'coral', 0, 0);
    const trail = art(parent, 'Guide wake');
    const waitingShip = ferry(parent, 'blue', 1, 1).addComponent(UIOpacity);
    const fullShip = ferry(parent, 'blue', 1, 2).addComponent(UIOpacity);

    const roads = art(parent, 'Guide roads');
    conveyorDeck(roads);
    conveyorLights(roads, 0, capacitySignal(0, 4));
    berthTrack(roads, berthX[0], false);
    berthTrack(roads, berthX[1], false);
    queueRoads(roads);
    car(roads, -laneSpacing, laneY, queueCarLength, 'coral');
    car(roads, 0, laneY, queueCarLength, 'mint');
    car(roads, -laneSpacing, laneY - queuePitch, queueCarLength, 'mint');
    car(roads, 0, laneY - queuePitch, queueCarLength, 'coral');
    const following = art(parent, 'Next in queue');
    car(following, 0, 0, queueCarLength, 'mint');
    const mover = art(parent, 'Guide car');
    car(mover, 0, 0, queueCarLength, 'blue');
    const moverOpacity = mover.node.addComponent(UIOpacity);
    queueTunnel(art(parent, 'Guide queue tunnel'));

    const tap = art(parent, 'Tap the front car');
    tap.node.setPosition(laneSpacing, laneY);
    tap.node.getComponent(UITransform)!.setContentSize(116, 118);
    tap.strokeColor = color('#A9FFF2');
    tap.lineWidth = 4;
    tap.roundRect(-40, -49, 80, 98, 14);
    tap.stroke();
    const glow = tap.node.addComponent(UIOpacity);

    const hand = art(parent, 'Guide tap hand');
    hand.fillColor = color('#FFF4D2');
    hand.moveTo(9, -22);
    hand.bezierCurveTo(6, -14, 4, -10, 0, -5);
    hand.bezierCurveTo(-4, 0, -1, 5, 3, 1);
    hand.lineTo(8, -3);
    hand.lineTo(8, 14);
    hand.bezierCurveTo(8, 22, 16, 22, 16, 14);
    hand.lineTo(16, 3);
    hand.bezierCurveTo(19, 7, 23, 6, 24, 2);
    hand.bezierCurveTo(28, 5, 32, 2, 32, -2);
    hand.bezierCurveTo(38, 0, 40, -5, 38, -10);
    hand.lineTo(34, -22);
    hand.close();
    hand.fill();
    line(hand, [11, -15, 33, -15], 3, '#D6A663');
    const handOpacity = hand.node.addComponent(UIOpacity);

    let time = 0;
    tap.node.on(Node.EventType.TOUCH_END, () => {
        if (time < tapAt || time > 7.2) {
            time = tapAt - 0.15;
            trail.clear();
        }
    });
    return dt => {
        time = (time + dt) % loopTime;
        const press = driveProgress((time - tapAt + 0.35) / 0.35);
        hand.node.setPosition(laneSpacing + 48 - 18 * press, laneY - 29 + 8 * press);
        hand.node.setScale(1 - 0.12 * press, 1 - 0.12 * press, 1);
        show(handOpacity, (tapAt + 0.15 - time) * 5);
        show(glow, Math.min(0.54 + 0.46 * press, (tapAt + 0.26 - time) * 4));
        const advance = driveProgress((time - tapAt - 0.38) / 0.55);
        following.node.setPosition(laneSpacing, laneY - queuePitch * (1 - advance));

        if (time < parkedAt) {
            let pose;
            const rollout = driveProgress((time - tapAt) / (mergedAt - tapAt), 0, guideBeltSpeed * (mergedAt - tapAt) / dispatch.length);
            if (time < mergedAt) {
                pose = dispatch.at(rollout);
            } else if (time < rampAt) {
                const belt = beltPoint(mergeEnd + (time - mergedAt) * guideBeltSpeed);
                pose = { x: belt.x, y: belt.y, heading: Math.atan2(belt.dy, belt.dx) * 180 / Math.PI };
            } else if (time < reverseAt) {
                const duration = reverseAt - rampAt;
                pose = parking.forward.at(driveProgress((time - rampAt) / duration, guideBeltSpeed * duration / parking.forward.length));
            } else {
                const reverse = parking.reverse.at(driveProgress((time - reverseAt) / (parkedAt - reverseAt)));
                pose = { ...reverse, heading: reverse.heading + 180 };
            }
            const aboard = driveProgress((time - rampAt - 0.14) / 0.42);
            const approach = driveProgress((rollout / approachFraction - 0.12) / 0.76);
            const length = queueCarLength + (roadCarLength - queueCarLength) * approach;
            const size = (length + (deckCarLength * shipScaleY - length) * aboard) / queueCarLength;
            mover.node.setPosition(pose.x, pose.y);
            mover.node.setRotationFromEuler(0, 0, pose.heading - 90);
            mover.node.setScale(size * (1 + (shipScaleX / shipScaleY - 1) * aboard), size, 1);
        }
        show(moverOpacity, time < parkedAt ? 1 : 0);
        show(waitingShip, time < parkedAt ? 1 : 0);
        const out = departureProgress((time - sailAt) / guideDepartureTime);
        const rise = (guideDepartureY - shipY) * out;
        fullShip.node.setPosition(berthX[1], shipY + rise);
        show(fullShip, time < parkedAt ? 0 : (1 - out) * 5);
        if (time >= sailAt) paintDepartureWake(trail, berthX[1], guideDepartureY, time - sailAt, guideDepartureTime);
    };
}
