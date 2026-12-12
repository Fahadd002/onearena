const fs = require('fs');

const svg = fs.readFileSync('public/marchent-icon/bKash.svg', 'utf8');
const paths = svg.match(/d="([^"]+)"/g) || [];

let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;

function processCoord(x, y) {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
}

for (const pathMatch of paths) {
    const d = pathMatch.slice(3, -1);
    const tokens = d.match(/[MmLlHhVvCcSsQqTtAa]|-?[0-9]*\.?[0-9]+(?:[eE][+-]?[0-9]+)?/g) || [];
    
    let currentX = 0, currentY = 0;
    let lastCmd = 'M';
    let startX = 0, startY = 0;
    let i = 0;
    
    while (i < tokens.length) {
        const token = tokens[i];
        const isCommand = /[MmLlHhVvCcSsQqTtAaZz]/.test(token);
        
        if (isCommand) {
            lastCmd = token;
            i++;
            const isRelative = token === token.toLowerCase();
            const cmd = token.toUpperCase();
            
            if (cmd === 'M' || cmd === 'L') {
                while (i < tokens.length && !/[MmLlHhVvCcSsQqTtAaZz]/.test(tokens[i])) {
                    const x = parseFloat(tokens[i++]);
                    const y = parseFloat(tokens[i++]);
                    if (cmd === 'M') startX = isRelative ? startX + x : x;
                    currentX = isRelative ? currentX + x : x;
                    currentY = isRelative ? currentY + y : y;
                    if (cmd === 'M') startY = isRelative ? startY + y : y;
                    processCoord(currentX, currentY);
                }
            } else if (cmd === 'H') {
                const x = parseFloat(tokens[i++]);
                currentX = isRelative ? currentX + x : x;
                processCoord(currentX, currentY);
            } else if (cmd === 'V') {
                const y = parseFloat(tokens[i++]);
                currentY = isRelative ? currentY + y : y;
                processCoord(currentX, currentY);
            } else if (cmd === 'C') {
                while (i < tokens.length && !/[MmLlHhVvCcSsQqTtAaZz]/.test(tokens[i])) {
                    const x1 = parseFloat(tokens[i++]); const y1 = parseFloat(tokens[i++]);
                    const x2 = parseFloat(tokens[i++]); const y2 = parseFloat(tokens[i++]);
                    const x = parseFloat(tokens[i++]); const y = parseFloat(tokens[i++]);
                    const absX1 = isRelative ? currentX + x1 : x1;
                    const absY1 = isRelative ? currentY + y1 : y1;
                    const absX2 = isRelative ? currentX + x2 : x2;
                    const absY2 = isRelative ? currentY + y2 : y2;
                    processCoord(absX1, absY1);
                    processCoord(absX2, absY2);
                    currentX = isRelative ? currentX + x : x;
                    currentY = isRelative ? currentY + y : y;
                    processCoord(currentX, currentY);
                }
            } else if (cmd === 'Q') {
                while (i < tokens.length && !/[MmLlHhVvCcSsQqTtAaZz]/.test(tokens[i])) {
                    const x1 = parseFloat(tokens[i++]); const y1 = parseFloat(tokens[i++]);
                    const x = parseFloat(tokens[i++]); const y = parseFloat(tokens[i++]);
                    const absX1 = isRelative ? currentX + x1 : x1;
                    const absY1 = isRelative ? currentY + y1 : y1;
                    processCoord(absX1, absY1);
                    currentX = isRelative ? currentX + x : x;
                    currentY = isRelative ? currentY + y : y;
                    processCoord(currentX, currentY);
                }
            } else if (cmd === 'A') {
                // skip 7 params
                i += 7;
            } else if (cmd === 'Z') {
                currentX = startX;
                currentY = startY;
            }
        } else {
            // implicit continuation
            i++;
        }
    }
}

console.log(`Content bounding box:`);
console.log(`  X: ${minX.toFixed(2)} to ${maxX.toFixed(2)}`);
console.log(`  Y: ${minY.toFixed(2)} to ${maxY.toFixed(2)}`);
console.log(`  Width: ${(maxX - minX).toFixed(2)}`);
console.log(`  Height: ${(maxY - minY).toFixed(2)}`);
console.log();
console.log(`Current viewBox: -37.062 -28.3525 321.204 170.115`);
console.log(`  viewBox X range: -37.062 to ${(-37.062 + 321.204).toFixed(3)}`);
console.log(`  viewBox Y range: -28.3525 to ${(-28.3525 + 170.115).toFixed(3)}`);
console.log();
console.log(`Top padding: ${minY - (-28.3525)}`);
console.log(`Bottom padding: ${(-28.3525 + 170.115) - maxY}`);
console.log(`Left padding: ${minX - (-37.062)}`);
console.log(`Right padding: ${(-37.062 + 321.204) - maxX}`);
