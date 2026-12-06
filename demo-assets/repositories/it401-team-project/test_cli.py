from cli_tracker import add_task, complete_task
def test_flow():
    t = add_task([], 'Write docs'); complete_task(t, 0); assert t[0]['done'] is True
