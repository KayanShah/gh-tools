import { Utilities } from './utils.js';
import { Request, Response } from 'express';
import { Fetcher } from './fetcher.js';
import { invalidUserSvg } from './svgs.js';
import { UserDetails } from './interfaces/interface.js';
import * as fs from 'fs';
import * as path from 'path';

export class Handlers {
    public getRoot(_req: Request, res: Response) {
        const html = fs.readFileSync(path.join(__dirname, 'landing.html'), 'utf8');
        res.send(html);
    }

    public async getGraph(req: Request, res: Response) {
        try {
            const utils = new Utilities(req.query);
            const fetcher = new Fetcher(utils.username);
            const queryOptions = utils.queryOptions();
            const fetchCalendarData = await fetcher.fetchContributions(
                utils.queryOptions().days,
                queryOptions.from,
                queryOptions.to,
            );
            const { finalGraph, header } = await utils.buildGraph(fetchCalendarData);
            utils.setHttpHeader(res, header.maxAge);
            res.status(200).send(finalGraph);
        } catch (error) {
            res.setHeader('Cache-Control', 'no-store, max-age=0');
            res.set('Content-Type', 'image/svg+xml');
            res.send(invalidUserSvg('Something unexpected happened 💥'));
        }
    }

    public async getData(req: Request, res: Response) {
        try {
            const utils = new Utilities(req.query);
            const fetcher = new Fetcher(utils.username);
            const fetchCalendarData: UserDetails | string = await fetcher.fetchContributions(
                utils.queryOptions().days,
            );
            if (typeof fetchCalendarData === 'object') {
                res.status(200).send(fetchCalendarData);
            } else {
                res.send(invalidUserSvg(fetchCalendarData));
            }
        } catch (error) {
            res.send(invalidUserSvg('Something unexpected happened 💥'));
        }
    }
}