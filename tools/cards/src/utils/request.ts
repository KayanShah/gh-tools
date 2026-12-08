import core from '@actions/core';
import rax from 'retry-axios';
import axios, {AxiosPromise} from 'axios';

rax.attach();

export default function request(header: any, data: any): AxiosPromise<any> {
    // raxConfig is added to AxiosRequestConfig by retry-axios
    return axios(<any>{
        url: 'https://api.github.com/graphql',
        method: 'post',
        headers: header,
        data: data,
        timeout: 9000,
        raxConfig: {
            retry: 1,
            noResponseRetries: 1,
            retryDelay: 1000,
            backoffType: 'linear',
            httpMethodsToRetry: ['POST'],
            onRetryAttempt: err => {
                const cfg = rax.getConfig(err);
                core.warning(err);
                core.warning(`Retry attempt #${cfg?.currentRetryAttempt}`);
            }
        }
    });
}
