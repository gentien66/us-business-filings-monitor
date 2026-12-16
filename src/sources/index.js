import { colorado } from './colorado.js';
import { connecticut } from './connecticut.js';
import { newyork } from './newyork.js';
import { oregon } from './oregon.js';

/** Registry of all supported state sources, keyed by input state code. */
export const SOURCES = {
    co: colorado,
    ct: connecticut,
    ny: newyork,
    or: oregon,
};

export const SOURCE_LIST = [colorado, connecticut, newyork, oregon];
