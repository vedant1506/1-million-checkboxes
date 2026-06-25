const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static('public'));

// 1. The Database: 1 Million items (1MB of memory)
// 0 = unchecked, 1 = checked
const checkboxes = new Uint8Array(1000000); 

// 2. The Buffer to prevent N^2 fan-out crashes
let clickBuffer = [];

io.on('connection', (socket) => {
    console.log(`User connected: ${socket.id}`);

    // Immediately send the exact state of all 1,000,000 boxes 
    // Sending it as a raw binary buffer is extremely fast compared to JSON
    socket.emit('initial-state', checkboxes.buffer);

    // Listen for a user clicking a box
    socket.on('toggle-box', (index) => {
        // Toggle the state (0 becomes 1, 1 becomes 0)
        checkboxes[index] = checkboxes[index] === 1 ? 0 : 1;
        
        // Push this single change into our buffer
        clickBuffer.push({ index, state: checkboxes[index] });
    });
});

// 3. The Batching Engine
// Every 50 milliseconds, send all accumulated clicks to everyone
setInterval(() => {
    if (clickBuffer.length > 0) {
        io.emit('batch-update', clickBuffer);
        clickBuffer = []; // Clear the buffer for the next 50ms cycle
    }
}, 50);

server.listen(9000, () => {
    console.log('⚡ 1 Million Checkboxes Server running on http://localhost:9000');
});