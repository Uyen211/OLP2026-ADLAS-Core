# Chương 6: Cây nhị phân & Cây tìm kiếm nhị phân (BST)

## 1. Tính chất BST

Mọi nút u trong cây con trái có khóa <= x.key, mọi nút v trong cây con phải có khóa >= x.key.

## 2. Các phép toán cơ bản

- `find(x)`: O(h) với h là chiều cao cây.
- `add(x)`: chèn tại vị trí lá.
- `remove(x)`: 3 trường hợp (lá, 1 con, 2 con thay bằng nút nhỏ nhất cây con phải).

## 3. Duyệt cây (Traversal)

In-order traversal trên BST luôn cho dãy khóa tăng dần.

---

### Ghi nhận bản quyền (TASL Attribution)

Title: Open Data Structures (in pseudocode, 0.1Gbeta)
Author: Pat Morin | Source: https://opendatastructures.org/
License: CC BY 2.5 CA (https://creativecommons.org/licenses/by/2.5/ca/)
