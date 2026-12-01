// Safety rules for the search box. Edit freely.
// This tool searches district WORK resources (forms, policies, schedules).
// It is not a photo, gossip or social-media search.

// Words that mean "I want pictures/media". These searches return nothing and are flagged for the admin.
export const MEDIA_WORDS = ['picture', 'pictures', 'pic', 'pics', 'photo', 'photos', 'photograph', 'image', 'images', 'selfie', 'video', 'videos', 'gallery', 'footage', 'instagram', 'tiktok', 'snapchat', 'facebook'];

// ...unless the search is clearly about a legitimate paperwork topic.
export const MEDIA_EXCEPTIONS = ['release', 'consent', 'permission', 'policy', 'form', 'waiver', 'opt out', 'opt-out', 'social media policy', 'policies', 'copyright', 'day', 'retake', 'calendar', 'schedule', 'order', 'yearbook', 'photographer', 'permission slip'];

// Clearly inappropriate searches. Kept short on purpose; extend with your own list.
export const INAPPROPRIATE = ['porn', 'nude', 'nudes', 'sexy', 'hot girls', 'hot girl', 'onlyfans', 'xxx', 'hookup', 'fuck', 'shit', 'bitch', 'ass'];
