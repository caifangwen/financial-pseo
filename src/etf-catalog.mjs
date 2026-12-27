import {securities} from '../data/catalog.mjs';
console.log(JSON.stringify(securities.filter(s=>s.report)));
