$('send').addEventListener('click', async () => {
    const c = $('cm').value.trim();

    if (!S.rating) {
        $('ferr').textContent =
            'Choose a star rating from 1 to 5.';
        return;
    }

    if (!c) {
        $('ferr').textContent =
            'Add a comment so we know what to improve.';
        $('cm').focus();
        return;
    }

    const sendButton = $('send');
    sendButton.disabled = true;
    $('ferr').textContent = '';

    try {
        const response = await fetch(
            '/feedback',
            {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    rating: S.rating,
                    comment: c
                })
            }
        );

        if (!response.ok) {
            throw new Error('Unable to save feedback');
        }

        $('fbform').classList.add('hide');
        $('thanks').classList.remove('hide');

        $('tmsg').textContent =
            'You gave ' + S.rating +
            ' out of 5 stars. Thank you for your feedback.';

    } catch (error) {
        $('ferr').textContent =
            'Feedback could not be saved. Please try again.';
        console.error(error);
    } finally {
        sendButton.disabled = false;
    }
});