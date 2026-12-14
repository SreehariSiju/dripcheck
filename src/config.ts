// Your Buy Me a Coffee username: the part after buymeacoffee.com/
// Leave it empty and the coffee buttons stay hidden.
export const COFFEE_USERNAME = 'sreeharisiju';

export const coffeeUrl = COFFEE_USERNAME ? `https://buymeacoffee.com/${encodeURIComponent(COFFEE_USERNAME)}` : null;
