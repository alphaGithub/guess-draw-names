// Avatar catalog shared by the browser (global AVATARS) and the server (require).
// Each avatar is an emoji on a two-colour gradient. Ids are stored on the user.
const AVATARS = (() => {
  const G = [
    ['#ff5a6e', '#ff9f68'], ['#4ade9a', '#1e9e6a'], ['#ffc857', '#ff8a3d'], ['#7cd4ff', '#3b82f6'],
    ['#a594ff', '#6d5dfc'], ['#ff8fb1', '#e0457b'], ['#5eead4', '#0ea5a4'], ['#fde68a', '#f59e0b'],
    ['#c4b5fd', '#8b5cf6'], ['#93c5fd', '#2563eb'], ['#fca5a5', '#dc2626'], ['#86efac', '#16a34a'],
  ];
  const list = [
    // Christmas crew
    ['santa', '🎅', 'Santa'], ['mrs-claus', '🤶', 'Mrs. Claus'], ['elf', '🧝', 'Elf'], ['snowman', '⛄', 'Snowman'],
    ['reindeer', '🦌', 'Reindeer'], ['penguin', '🐧', 'Penguin'], ['polar-bear', '🐻‍❄️', 'Polar bear'], ['tree', '🎄', 'Christmas tree'],
    ['gift', '🎁', 'Gift'], ['bell', '🔔', 'Bell'], ['star', '🌟', 'Star'], ['snowflake', '❄️', 'Snowflake'],
    ['cookie', '🍪', 'Cookie'], ['candy', '🍭', 'Lollipop'], ['cocoa', '☕', 'Hot cocoa'], ['mittens', '🧤', 'Mittens'],
    ['scarf', '🧣', 'Scarf'], ['candle', '🕯️', 'Candle'], ['ribbon', '🎀', 'Ribbon'], ['teddy', '🧸', 'Teddy bear'],
    // Animals
    ['fox', '🦊', 'Fox'], ['cat', '🐱', 'Cat'], ['dog', '🐶', 'Dog'], ['panda', '🐼', 'Panda'],
    ['koala', '🐨', 'Koala'], ['lion', '🦁', 'Lion'], ['tiger', '🐯', 'Tiger'], ['frog', '🐸', 'Frog'],
    ['monkey', '🐵', 'Monkey'], ['unicorn', '🦄', 'Unicorn'], ['octopus', '🐙', 'Octopus'], ['owl', '🦉', 'Owl'],
    ['bunny', '🐰', 'Bunny'], ['hamster', '🐹', 'Hamster'], ['bear', '🐻', 'Bear'], ['pig', '🐷', 'Pig'],
    ['t-rex', '🦖', 'T-Rex'], ['whale', '🐳', 'Whale'], ['dolphin', '🐬', 'Dolphin'], ['butterfly', '🦋', 'Butterfly'],
    ['bee', '🐝', 'Bee'], ['turtle', '🐢', 'Turtle'], ['flamingo', '🦩', 'Flamingo'], ['hedgehog', '🦔', 'Hedgehog'],
    ['sloth', '🦥', 'Sloth'], ['otter', '🦦', 'Otter'], ['parrot', '🦜', 'Parrot'], ['dragon', '🐉', 'Dragon'],
    // Characters
    ['alien', '👽', 'Alien'], ['robot', '🤖', 'Robot'], ['ghost', '👻', 'Ghost'], ['ninja', '🥷', 'Ninja'],
    ['astronaut', '🧑‍🚀', 'Astronaut'], ['wizard', '🧙', 'Wizard'], ['superhero', '🦸', 'Superhero'], ['mermaid', '🧜', 'Mermaid'],
    ['genie', '🧞', 'Genie'], ['crown', '👑', 'Royalty'],
    // Fun stuff
    ['cupcake', '🧁', 'Cupcake'], ['donut', '🍩', 'Donut'], ['pizza', '🍕', 'Pizza'], ['avocado', '🥑', 'Avocado'],
    ['rocket', '🚀', 'Rocket'], ['rainbow', '🌈', 'Rainbow'], ['moon', '🌙', 'Moon'], ['sunflower', '🌻', 'Sunflower'],
    ['cactus', '🌵', 'Cactus'], ['sparkles', '✨', 'Sparkles'],
  ];
  return list.map(([id, emoji, label], i) => ({ id, emoji, label, colors: G[i % G.length] }));
})();

if (typeof module !== 'undefined' && module.exports) module.exports = AVATARS;
