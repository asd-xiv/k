# Domain Vocabulary

| Term        | Means                                                                                    |
| :---------- | :--------------------------------------------------------------------------------------- |
| Relation    | A named link from a table to another: `one`, `many`, or `many` with `via`                |
| Link column | A column a Relation joins on, eg. `todo_id`                                              |
| Transform   | A column's `write` and `read` functions: its value to what the database stores, and back |
| Model       | The Relations, Transforms and primary key of one table, as a plain object                |
| Include     | A Relation a read adds to each row, under the Relation's name                            |
| Batch       | The rows that one statement of a bulk write inserts, updates or deletes                  |
