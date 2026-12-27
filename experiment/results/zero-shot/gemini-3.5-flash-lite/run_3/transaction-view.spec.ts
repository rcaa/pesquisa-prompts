import { TransactionRequestStatus } from "../../../src/models";

describe("Transaction View", () => {
  let user: any;
  let contactUser: any;
  let publicTransaction: any;

  beforeEach(() => {
    cy.task("db:seed");
    cy.database("find", "users", { username: "edgar.johns" }).then((u) => {
      user = u;
    });
    cy.database("find", "users", { username: "heath.cotter" }).then((u) => {
      contactUser = u;
    });
  });

  it("renders transaction detail view with header, participants, amount, and comments", () => {
    cy.database("find", "transactions", { senderId: user.id }).then((tx: any) => {
      publicTransaction = tx;
      cy.loginByXstate(user.username);
      cy.visit(`/transaction/${publicTransaction.id}`);

      cy.getBySel("transaction-detail-header").should("be.visible");
      cy.getBySel(`transaction-item-${publicTransaction.id}`).should("be.visible");
      cy.getBySel(`transaction-like-count-${publicTransaction.id}`).should("be.visible");
      cy.getBySel(`transaction-like-button-${publicTransaction.id}`).should("be.visible");
      cy.getBySel(`transaction-comment-input-${publicTransaction.id}`).should("be.visible");
    });
  });

  it("allows user to like a transaction", () => {
    cy.database("find", "transactions", { senderId: contactUser.id }).then((tx: any) => {
      publicTransaction = tx;
      cy.loginByXstate(user.username);
      cy.visit(`/transaction/${publicTransaction.id}`);

      cy.getBySel(`transaction-like-count-${publicTransaction.id}`).then(($count) => {
        const initialCount = parseInt($count.text().trim(), 10);
        cy.getBySel(`transaction-like-button-${publicTransaction.id}`).click();
        cy.getBySel(`transaction-like-count-${publicTransaction.id}`).should(
          "contain",
          initialCount + 1
        );
      });
      cy.getBySel(`transaction-like-button-${publicTransaction.id}`).should("be.disabled");
    });
  });

  it("allows user to add a comment to a transaction", () => {
    cy.database("find", "transactions", { senderId: contactUser.id }).then((tx: any) => {
      publicTransaction = tx;
      cy.loginByXstate(user.username);
      cy.visit(`/transaction/${publicTransaction.id}`);

      const commentText = "Great transaction!";
      cy.getBySel(`transaction-comment-input-${publicTransaction.id}`)
        .type(`${commentText}{enter}`);

      cy.contains(commentText).should("be.visible");
    });
  });

  it("allows user to accept a payment request", () => {
    cy.createTransaction({
      transactionType: "request",
      amount: 5000,
      description: "Dinner last night",
      sender: user,
      receiver: contactUser,
    }).then((response: any) => {
      const transactionId = response.transaction.id;
      cy.loginByXstate(contactUser.username);
      cy.visit(`/transaction/${transactionId}`);

      cy.getBySel(`transaction-accept-request-${transactionId}`).should("be.visible").click();
      cy.getBySel(`transaction-accept-request-${transactionId}`).should("not.be.visible");
    });
  });

  it("allows user to reject a payment request", () => {
    cy.createTransaction({
      transactionType: "request",
      amount: 7500,
      description: "Concert tickets",
      sender: user,
      receiver: contactUser,
    }).then((response: any) => {
      const transactionId = response.transaction.id;
      cy.loginByXstate(contactUser.username);
      cy.visit(`/transaction/${transactionId}`);

      cy.getBySel(`transaction-reject-request-${transactionId}`).should("be.visible").click();
      cy.getBySel(`transaction-reject-request-${transactionId}`).should("not.be.visible");
    });
  });
});
