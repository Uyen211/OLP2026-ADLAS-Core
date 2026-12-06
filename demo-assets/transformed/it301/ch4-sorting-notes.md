# Chương 4: Thuật toán Sắp xếp (Sorting Algorithms)

## 1. Giới hạn dưới của Sắp xếp dựa trên So sánh
Mọi thuật toán sắp xếp chỉ dùng phép so sánh cặp phần tử (`a < b`) đều có thể mô hình hóa bằng một **cây quyết định nhị phân** (binary decision tree). Với `n` phần tử có `n!` hoán vị khác nhau, cây quyết định phải có ít nhất `n!` lá, suy ra chiều cao tối thiểu là `log2(n!) = Ω(n log n)`.

## 2. Merge Sort (Sắp xếp Trộn)
- **Chiến lược:** Chia để trị (Divide and Conquer).
- **Điều kiện dừng (Base case):** `len(arr) <= 1`.
- **Quá trình trộn (`merge`):** Duyệt đồng thời hai mảng con đã sắp xếp `left` và `right`. Nếu `left[i] <= right[j]`, chọn `left[i]` trước để đảm bảo **tính ổn định (stability)**.
- **Độ phức tạp:** Thời gian `O(n log n)` trong mọi trường hợp; Không gian phụ `O(n)` cho mảng tạm khi trộn.

## 3. Quick Sort (Sắp xếp Nhanh)
- **Chiến lược:** Chọn phần tử chốt (`pivot`), thực hiện phân hoạch (`partition`) đưa các phần tử nhỏ hơn hoặc bằng pivot sang trái, lớn hơn sang phải.
- **Trường hợp xấu nhất:** Khi mảng đầu vào đã có thứ tự và luôn chọn `pivot = arr[0]` (hoặc `arr[-1]`), cây đệ quy bị lệch `0` và `n - 1` phần tử, làm độ phức tạp suy biến thành `O(n^2)`.
- **Khắc phục:** Chọn `pivot` ngẫu nhiên (`random.choice`) hoặc Median-of-Three để đạt kỳ vọng `O(n log n)`.

## 4. So sánh nhanh Merge Sort vs Quick Sort
| Thuật toán | Tốt nhất | Trung bình | Xấu nhất | Bộ nhớ phụ | Ổn định (Stable) |
|---|---|---|---|---|---|
| Merge Sort | O(n log n) | O(n log n) | O(n log n) | O(n) | Có |
| Quick Sort | O(n log n) | O(n log n) | O(n^2) | O(log n) | Không (bản chuẩn) |
| Heap Sort | O(n log n) | O(n log n) | O(n log n) | O(1) | Không |

---
*Nguồn tham khảo: Pat Morin, "Open Data Structures (in pseudocode, 0.1Gβ)", Chapter 11 (https://opendatastructures.org/), cấp phép theo CC BY 2.5 Canada.*
