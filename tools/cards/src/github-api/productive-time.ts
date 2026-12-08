import request from '../utils/request.js';

export class ProfuctiveTime {
    productiveDate: Date[] = [];

    public addProductiveDate(date: Date) {
        this.productiveDate.push(date);
    }
}

const userIdFetcher = (token: string, variables: any) => {
    return request(
        {
            Authorization: `bearer ${token}`
        },
        {
            query: `
      query getUserId($login: String!) {
        user(login: $login) {
            id
        }
      }
     `,
            variables
        }
    );
};

// We use commit datetime to calculate productive time
const fetcher = (token: string, variables: any) => {
    return request(
        {
            Authorization: `bearer ${token}`
        },
        {
            query: `
      query ProductiveTime($login: String!,$userId: ID!,$until: GitTimestamp!,$since: GitTimestamp!,$repos: Int!,$commits: Int!) {
        user(login: $login) {
          contributionsCollection{
            commitContributionsByRepository(maxRepositories:$repos) {
              repository {
                defaultBranchRef {
                  target {
                    ... on Commit {
                      history(first: $commits,since: $since,until: $until,author:{id:$userId}) {
                        edges {
                          node {
                            message
                            author{
                              email
                            }
                            committedDate
                          }
                        }
                      }
                    }
                  }
                }
                name
              }
            }
          }
        }
      }
     `,
            variables
        }
    );
};

// get productive time
export async function getProductiveTime(
    username: string,
    until: string,
    since: string,
    token: string
): Promise<ProfuctiveTime> {
    const userIdResponse = await userIdFetcher(token, {
        login: username
    });

    if (userIdResponse.data.errors) {
        throw Error(userIdResponse.data.errors[0].message || 'GetProductiveTime failed');
    }

    const userId = userIdResponse.data.data.user.id;
    // The full query (50 repos x 50 commits) is heavy enough that GitHub sometimes
    // answers 502 or times out. On a server error, retry with a smaller sample.
    const sizes = [
        {repos: 50, commits: 50},
        {repos: 20, commits: 30},
        {repos: 10, commits: 20}
    ];
    let res: any;
    for (let i = 0; i < sizes.length; i++) {
        try {
            res = await fetcher(token, {login: username, userId, until, since, ...sizes[i]});
            break;
        } catch (err: any) {
            const status = err?.response?.status;
            const serverError = status === undefined || status >= 500;
            if (!serverError || i === sizes.length - 1) throw err;
            console.log(`ProductiveTime query failed (${status ?? err.code}); retrying with ${JSON.stringify(sizes[i + 1])}`);
        }
    }

    if (res.data.errors) {
        throw Error(res.data.errors[0].message || 'GetProductiveTime failed');
    }

    const productiveTime = new ProfuctiveTime();
    res.data.data.user.contributionsCollection.commitContributionsByRepository.forEach(
        (node: {
            repository: {
                defaultBranchRef: {target: {history: {edges: any[]}}} | null;
            };
        }) => {
            if (node.repository.defaultBranchRef != null) {
                node.repository.defaultBranchRef.target.history.edges.forEach(node => {
                    productiveTime.addProductiveDate(node.node.committedDate);
                });
            }
        }
    );

    return productiveTime;
}
