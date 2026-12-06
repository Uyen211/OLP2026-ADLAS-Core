def add_task(tasks, title):
    tasks.append({'title': title, 'done': False})
    return tasks
def complete_task(tasks, idx):
    tasks[idx]['done'] = True
    return tasks
