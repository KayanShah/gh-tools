import {Card} from '../../src/templates/card.js';
import {Theme, ThemeMap} from '../../src/const/theme.js';

export const getErrorMsgCard = function (msg: string, themeName: string) {
    // Copy the theme: setting title on the shared object turned that theme's titles red for later requests.
    const theme: Theme = {...(ThemeMap.get(themeName) ?? ThemeMap.get('default')!), title: 'red'};

    const card = new Card('ERROR!!!', 340, 200, theme);
    const svg = card.getSVG();
    const panel = svg.append('g').attr('transform', `translate(30,20)`);
    panel.append('text').attr('y', `${card.yPadding}`).style('font-size', `14px`).style('fill', 'red').text(msg);

    return card.toString();
};
