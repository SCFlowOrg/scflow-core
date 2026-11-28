# Document notes

## Document Note

*Definition.*

A **document note** is a titled text about the document as a whole, such as its context or its assumptions. It is not part of the flow model: it annotates no entity, and it is not a [note](flow-model.md#note).

- A document note has an id, a `title` and a `content` in Markdown, both in one or more languages and both required.
- It belongs to the dataset and to no entity, so deleting an entity never deletes it.
- The document notes of a dataset form one flat list, ordered by their `position`, numbered from 1 with no gap.
- It carries no tags and no notes, and takes no part in the network rules.
- A person writes and reads them; an AI assistant reads them as the context of the document.
