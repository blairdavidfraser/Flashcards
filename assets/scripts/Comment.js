//=============================================================================
// Comment.js
//
// A class representing a comment or blank line in a dataset text file.
//=============================================================================
export class Comment {
    constructor(value) {
        this.type = "Comment";
        this.value = value.trim();
    }
}