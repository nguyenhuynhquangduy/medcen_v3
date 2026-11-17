
const path = require('node:path');
const { pathToFileURL } = require('node:url');

let edgeInstance;

async function configureEdge() {
    if (edgeInstance) {
        return edgeInstance;
    }

    const { Edge } = await import('edge.js');

    const edge = Edge.create({
        cache: process.env.NODE_ENV === 'production'
    });

    const viewsPath = path.resolve(__dirname, '../views');

    edge.mount(pathToFileURL(viewsPath));

    edgeInstance = edge;

    return edge;
}

module.exports = configureEdge;
/*
Giải thích các phần quan trọng:

1. require('node:path')

Module có sẵn trong Node.js, dùng xử lý đường dẫn.

2. pathToFileURL()

Chuyển đường dẫn thư mục thành URL dạng file://, đúng với cách Edge đăng ký template directory.

3. await import('edge.js')

Đây chính là phần kết nối giữa CommonJS và ESM.
const { Edge } = await import('edge.js');
Node.js sẽ tải Edge theo cơ chế ESM, trong khi file cấu hình của chúng ta vẫn là CommonJS.

4. Edge.create()

Khởi tạo một instance Edge.

5. edge.mount()

Đăng ký thư mục chứa template. Sau này chúng ta có thể render các file trong views bằng tên tương đối.

6. cache

Chỉ bật cache template khi chạy production.

Các API này theo tài liệu chính thức của Edge.js. 
Edge Documentation+1
*/