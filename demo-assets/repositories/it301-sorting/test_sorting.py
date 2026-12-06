from merge_sort import merge_sort
from quick_sort import quick_sort

def test_edge_cases():
    for fn in (merge_sort, quick_sort):
        assert fn([]) == []
        assert fn([42]) == [42]
        assert fn([5, 1, 5, 2, 1]) == [1, 1, 2, 5, 5]

def test_merge_sort_stability():
    records = [(2, 'a'), (1, 'x'), (2, 'b'), (1, 'y')]
    assert merge_sort(records, key=lambda r: r[0]) == [(1, 'x'), (1, 'y'), (2, 'a'), (2, 'b')]
