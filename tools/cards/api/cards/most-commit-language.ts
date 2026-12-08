import {getCommitsLanguageSVGWithThemeName} from '../../src/cards/most-commit-language-card.js';
import {getGitHubToken} from '../utils/github-token-updater.js';
import {getErrorMsgCard} from '../utils/error-card.js';
import {sendAnalytics} from '../../src/utils/analytics.js';
import {CONST_CACHE_CONTROL} from '../../src/const/cache.js';
import {translateLanguage} from '../../src/utils/translator.js';
import type {VercelRequest, VercelResponse} from '@vercel/node';

export default async (req: VercelRequest, res: VercelResponse) => {
    const {username, theme = 'default', exclude = ''} = req.query;

    if (typeof theme !== 'string') {
        res.status(400).send('theme must be a string');
        return;
    }
    if (typeof username !== 'string') {
        res.status(400).send('username must be a string');
        return;
    }
    if (typeof exclude !== 'string') {
        res.status(400).send('exclude must be a string');
        return;
    }
    const excludeArr = <string[]>[];
    exclude.split(',').forEach(function (val) {
        const translatedLanguage = translateLanguage(val);
        excludeArr.push(translatedLanguage.toLowerCase());
    });

    try {
        let token = getGitHubToken(0);
        let tokenIndex = 0;
        while (true) {
            try {
                const cardSVG = await getCommitsLanguageSVGWithThemeName(username, theme, excludeArr, token);
                await sendAnalytics('most-commit-language-card', {username, theme}, req.headers);
                res.setHeader('Content-Type', 'image/svg+xml');
                res.setHeader('Cache-Control', CONST_CACHE_CONTROL);
                res.send(cardSVG);
                return;
            } catch (err: any) {
                console.log(err.message);
                // We update github token and try again, until getNextGitHubToken throw an Error
                if (err.response && (err.response.status === 403 || err.response.status === 401)) {
                    tokenIndex += 1;
                    token = getGitHubToken(tokenIndex);
                } else {
                    throw err;
                }
            }
        }
    } catch (err: any) {
        console.log(err);
        res.setHeader('Content-Type', 'image/svg+xml');
        // Never cache an error card: the next request should try GitHub again.
        res.setHeader('Cache-Control', 'no-store, max-age=0');
        res.send(getErrorMsgCard(err.message, theme));
    }
};
