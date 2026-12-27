import { TransactionRequestStatus } from "../../../src/models";

describe("Transaction View", function () {
  let user: any;
  let contactUser: any;
  let transaction: any;
  let requestTransaction: any;

  beforeEach(function () {
    cy.task("db:seed");

    cy.database("find", "users", { username: "edgar.johns" }).then((u) => {
      user = u;
    });

    cy.database("find", "users", { username: "heath.collier" }).then((cu) => {
      contactUser = cu;
    });

    cy.database("find", "transactions", { senderId: "edgar.johns" }).then((t) => {
      transaction = t;
    });

    cy.database("find", "transactions", {
      senderId: "heath.collier",
      receiverId: "edgar.johns",
      requestStatus: TransactionRequestStatus.pending,
    }).then((rt) => {
      requestTransaction = rt;
    });

    cy.loginByXstate("edgar.johns");
  });

  it("displays transaction details, likes, and allows adding comments", function () {
    cy.visit(`/transaction/${transaction.id}`);

    cy.getBySel("transaction-detail-header").should("be.visible");
    cy.getBySel(`transaction-item-${transaction.id}`).should("be.visible");

    // Like the transaction
    cy.getBySel(`transaction-like-button-${transaction.id}`).click();
    cy.getBySel(`transaction-like-count-${transaction.id}`).should("contain", "1");
    cy.getBySel(`transaction-like-button-${transaction.id}`).should("be.disabled");

    // Add a comment to the transaction
    const commentText = "Great transaction!";
    cy.getBySel(`transaction-comment-input-${transaction.id}`)
      .type(`${commentText}{enter}`);

    cy.getBySelLike("comment-list-item").should("contain", commentText);
  });

  it("allows a user to accept a payment request", function () {
    cy.visit(`/transaction/${requestTransaction.id}`);

    cy.getBySel("transaction-detail-header").should("be.visible");
    cy.getBySel(`transaction-item-${requestTransaction.id}`).should("be.visible");
    cy.getBySel(`transaction-accept-request-${requestTransaction.id}`).should("be.visible");

    cy.getBySel(`transaction-accept-request-${requestTransaction.id}`).click();

    cy.getBySel(`transaction-accept-request-${requestTransaction.id}`).should("not.be.visible");
  });

  it("allows a user to reject a payment request", function () {
    cy.visit(`/transaction/${requestTransaction.id}`);

    cy.getBySel("transaction-detail-header").should("be.visible");
    cy.getBySel(`transaction-item-${requestTransaction.id}`).should("be.visible");
    cy.getBySel(`transaction-reject-request-${requestTransaction.id}`).should("be.visible");

    cy.getBySel(`transaction-reject-request-${requestTransaction.id}`).click();

    cy.getBySel(`transaction-reject-request-${requestTransaction.id}`).should("not.be.visible");
  });
});
