/// <reference types="cypress" />

/**
 * Cypress Real World App – Transaction View tests
 *
 * Covers:
 *  • Viewing a transaction detail page
 *  • Liking a transaction
 *  • Adding a comment
 *  • Accepting / rejecting a payment request
 *
 * Uses the custom commands defined in `cypress/support/commands.ts`
 * and the database task helpers from `cypress/plugins/index.ts`.
 */

describe('Transaction View', () => {
  const userA = { username: 'user1' };
  const userB = { username: 'user2' };
  const defaultPassword = Cypress.env('defaultPassword');

  /**
   * Seed the DB once before the whole suite runs.
   */
  before(() => {
    cy.task('db:seed');
  });

  /**
   * Helper – fetch a user (including its id) from the seeded DB.
   */
  const fetchUser = (username: string) => {
    return cy
      .task<any>('find:database', {
        entity: 'users',
        query: { username },
      })
      .then((user) => {
        expect(user).to.have.property('id');
        return user;
      });
  };

  /**
   * Helper – create a transaction via the UI command and then
   * retrieve its id from the DB (by description).
   */
  const createAndFetchTransaction = (
    payload: {
      transactionType: string;
      sender: any;
      receiver: any;
      amount: number;
      description: string;
    },
  ) => {
    // create via the custom command
    cy.createTransaction(payload);

    // wait a short moment for the DB to be updated
    cy.wait(500);

    // fetch the newly created transaction by its unique description
    return cy
      .task<any>('filter:database', {
        entity: 'transactions',
        query: { description: payload.description },
      })
      .then((results: any[]) => {
        expect(results).to.have.length.at.least(1);
        // pick the most recent one (the last in the array)
        const tx = results[results.length - 1];
        expect(tx).to.have.property('id');
        return tx;
      });
  };

  /**
   * Before each test we log in as userA (user1) – the default user.
   */
  beforeEach(() => {
    cy.login(userA.username, defaultPassword);
  });

  context('Viewing a transaction detail page', () => {
    it('displays transaction information correctly', () => {
      // fetch both users from the DB
      cy.wrap(null).then(async () => {
        const sender = await fetchUser(userA.username);
        const receiver = await fetchUser(userB.username);

        // create a payment transaction
        const description = `Cypress payment ${Date.now()}`;
        const payload = {
          transactionType: 'PAYMENT',
          sender,
          receiver,
          amount: 12345, // $123.45 (cents)
          description,
        };

        const tx = await createAndFetchTransaction(payload);

        // visit the detail page
        cy.visit(`/transactions/${tx.id}`);

        // header
        cy.getBySel('transaction-detail-header')
          .should('be.visible')
          .and('contain', 'Transaction Detail');

        // transaction item container
        cy.getBySel(`transaction-item-${tx.id}`).should('be.visible');

        // description
        cy.getBySel(`transaction-item-${tx.id}`)
          .contains(payload.description)
          .should('be.visible');

        // amount (formatted – we just check that the number appears)
        cy.getBySel(`transaction-item-${tx.id}`)
          .should('contain', '$123.45');

        // like count starts at 0
        cy.getBySel(`transaction-like-count-${tx.id}`).should('contain', '0');

        // comment input exists
        cy.get(`[data-test=transaction-comment-input-${tx.id}]`).should('exist');
      });
    });
  });

  context('Liking a transaction', () => {
    it('increments like count and disables the like button for the same user', () => {
      cy.wrap(null).then(async () => {
        const sender = await fetchUser(userA.username);
        const receiver = await fetchUser(userB.username);
        const description = `Cypress like ${Date.now()}`;
        const payload = {
          transactionType: 'PAYMENT',
          sender,
          receiver,
          amount: 5000,
          description,
        };
        const tx = await createAndFetchTransaction(payload);

        cy.visit(`/transactions/${tx.id}`);

        // initial count
        cy.getBySel(`transaction-like-count-${tx.id}`).should('contain', '0');

        // click like
        cy.getBySel(`transaction-like-button-${tx.id}`).click();

        // count should become 1
        cy.getBySel(`transaction-like-count-${tx.id}`).should('contain', '1');

        // button should now be disabled
        cy.getBySel(`transaction-like-button-${tx.id}`).should('be.disabled');
      });
    });
  });

  context('Commenting on a transaction', () => {
    it('adds a comment and displays it in the comment list', () => {
      cy.wrap(null).then(async () => {
        const sender = await fetchUser(userA.username);
        const receiver = await fetchUser(userB.username);
        const description = `Cypress comment ${Date.now()}`;
        const payload = {
          transactionType: 'PAYMENT',
          sender,
          receiver,
          amount: 2500,
          description,
        };
        const tx = await createAndFetchTransaction(payload);

        cy.visit(`/transactions/${tx.id}`);

        const commentText = 'Great transaction!';

        // type comment and submit (press Enter)
        cy.get(`[data-test=transaction-comment-input-${tx.id}]`)
          .type(`${commentText}{enter}`);

        // comment should appear in the list
        cy.getBySelLike('comment-list-item-')
          .should('contain', commentText);
      });
    });
  });

  context('Accepting / rejecting a payment request', () => {
    it('allows the receiver to accept a pending request', () => {
      // Log in as the receiver (user2) for this scenario
      cy.login(userB.username, defaultPassword);

      cy.wrap(null).then(async () => {
        const sender = await fetchUser(userA.username);
        const receiver = await fetchUser(userB.username);
        const description = `Cypress request ${Date.now()}`;
        const payload = {
          transactionType: 'REQUEST',
          sender,
          receiver,
          amount: 7500,
          description,
        };
        const tx = await createAndFetchTransaction(payload);

        cy.visit(`/transactions/${tx.id}`);

        // accept button should be visible
        cy.getBySel(`transaction-accept-request-${tx.id}`).should('be.visible');
        cy.getBySel(`transaction-reject-request-${tx.id}`).should('be.visible');

        // click accept
        cy.getBySel(`transaction-accept-request-${tx.id}`).click();

        // after acceptance the buttons disappear
        cy.getBySel(`transaction-accept-request-${tx.id}`).should('not.exist');
        cy.getBySel(`transaction-reject-request-${tx.id}`).should('not.exist');

        // optionally verify DB state (requestStatus = accepted)
        cy.task<any>('find:database', {
          entity: 'transactions',
          query: { id: tx.id },
        }).then((updatedTx) => {
          expect(updatedTx.requestStatus).to.eq('accepted');
        });
      });
    });

    it('allows the receiver to reject a pending request', () => {
      // Log in as the receiver (user2) for this scenario
      cy.login(userB.username, defaultPassword);

      cy.wrap(null).then(async () => {
        const sender = await fetchUser(userA.username);
        const receiver = await fetchUser(userB.username);
        const description = `Cypress reject ${Date.now()}`;
        const payload = {
          transactionType: 'REQUEST',
          sender,
          receiver,
          amount: 3000,
          description,
        };
        const tx = await createAndFetchTransaction(payload);

        cy.visit(`/transactions/${tx.id}`);

        // reject button should be visible
        cy.getBySel(`transaction-reject-request-${tx.id}`).should('be.visible');

        // click reject
        cy.getBySel(`transaction-reject-request-${tx.id}`).click();

        // after rejection the buttons disappear
        cy.getBySel(`transaction-accept-request-${tx.id}`).should('not.exist');
        cy.getBySel(`transaction-reject-request-${tx.id}`).should('not.exist');

        // verify DB state (requestStatus = rejected)
        cy.task<any>('find:database', {
          entity: 'transactions',
          query: { id: tx.id },
        }).then((updatedTx) => {
          expect(updatedTx.requestStatus).to.eq('rejected');
        });
      });
    });
  });
});
