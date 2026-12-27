/// <reference types="cypress" />

describe("Transaction View", () => {
  let testUser: any;
  let anotherUser: any;
  let testTransaction: any;

  beforeEach(() => {
    cy.task("db:seed");

    cy.database("find", "users", { username: "edgar.johns" }).then((user) => {
      testUser = user;
    });

    cy.database("find", "users", { username: "heath.botsford" }).then((user) => {
      anotherUser = user;
    });

    cy.database("find", "transactions", { senderId: "edgar.johns" }).then((transaction) => {
      testTransaction = transaction;
    });
  });

  it("displays transaction details, allows liking, and commenting", () => {
    cy.login(testUser.username, "s3cret");

    cy.server();
    cy.route("GET", `/transactions/*`).as("getTransactionDetail");
    cy.route("POST", `/likes/*`).as("postLike");
    cy.route("POST", `/comments/*`).as("postComment");

    cy.visit(`/transaction/${testTransaction.id}`);

    cy.wait("@getTransactionDetail");

    cy.getBySel("transaction-detail-header").should("be.visible");
    cy.getBySel(`transaction-item-${testTransaction.id}`).should("be.visible");

    // Like transaction
    cy.getBySel(`transaction-like-button-${testTransaction.id}`).click();
    cy.wait("@postLike").its("status").should("equal", 200);
    cy.getBySel(`transaction-like-count-${testTransaction.id}`).should("contain", "1");

    // Add comment
    const commentText = "Thanks for the payment!";
    cy.getBySel(`transaction-comment-input-${testTransaction.id}`)
      .type(`${commentText}{enter}`);

    cy.wait("@postComment").its("status").should("equal", 200);
    cy.getBySelLike("comment-list-item").should("contain", commentText);
  });

  it("allows receiver to accept a pending payment request", () => {
    // Create a payment request where anotherUser requests money from testUser
    cy.loginByApi(anotherUser.username, "s3cret").then((response) => {
      const accessToken = response.body.accessToken;
      return cy.request({
        method: "POST",
        url: `${Cypress.env("apiUrl")}/transactions`,
        headers: {
          authorization: `Bearer ${accessToken}`,
        },
        body: {
          amount: 5000,
          description: "Dinner split request",
          receiverId: testUser.id,
          senderId: anotherUser.id,
          transactionType: "request",
        },
      });
    }).then((response) => {
      const createdTx = response.body.transaction;

      cy.login(testUser.username, "s3cret");

      cy.server();
      cy.route("PATCH", `/transactions/*`).as("updateTransaction");

      cy.visit(`/transaction/${createdTx.id}`);

      cy.getBySel(`transaction-accept-request-${createdTx.id}`)
        .should("be.visible")
        .click();

      cy.wait("@updateTransaction").its("status").should("equal", 204);
      cy.getBySel(`transaction-accept-request-${createdTx.id}`).should("not.be.visible");
    });
  });
});
