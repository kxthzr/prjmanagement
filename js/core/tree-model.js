import { BUBBLES, BASE } from '../data/bubbles/index.js';
import { slug } from './dom.js';

const abs = (u) => (u[0] === '/' ? BASE + u : u);
export const TREE = BUBBLES;
export const LEAVES = {};      // id -> { id, t, u, k, path, top }
const byBubble = TREE.map(() => []);

TREE.forEach((bubble, top) => {
  (function walk(nodes, path) {
    nodes.forEach((n) => {
      if (n.leaf) {
        const id = n.id || slug(n.t);
        n.id = id;
        LEAVES[id] = { id, t: n.t, u: abs(n.u), k: n.k || '', path: path.join(' › '), top };
        byBubble[top].push(id);
      } else walk(n.c, path.concat(n.t));
    });
  })(bubble.c, [bubble.t]);
});

export const bubbleLeaves = (i) => byBubble[i].map((id) => LEAVES[id]);
export const count = (n) => (n.leaf ? 1 : n.c.reduce((a, x) => a + count(x), 0));
