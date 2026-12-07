type PostWithCounts = {
    _count: {
        likes: number;
        comments: number;
    };
    likes: {
        id: string;
    }[];
}

export function attachCounts<T extends PostWithCounts>(posts: T[]) {
    return posts.map(({_count, likes, ...post}) => ({
        ...post,
        likeCount: _count.likes,
        commentCount: _count.comments,
        likedByMe: likes.length > 0,
    }));
}
