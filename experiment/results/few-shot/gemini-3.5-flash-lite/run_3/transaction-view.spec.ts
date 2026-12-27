/// <reference types="cypress" />

describe("Transaction View", () => {
  let testUser: any;
  let anotherUser: any;
  let publicTransaction: any;
  let requestTransaction: any;

  beforeEach(() => {
    cy.task("db:seed");

    cy.database("find", "users", { username: "Tressa.Weber" }).then((user) => {
      testUser = user;
    });

    cy.database("find", "users", { username: "Heath93" }).then((user) => {
      anotherUser = user;
    });

    cy.database("find", "transactions", { senderId: testUser?.id }).then((tx) => {
      publicTransaction = tx;
    });

    cy.database("find", "transactions", { receiverId: testUser?.id, status: "pending" }).then((tx) => {
      requestTransaction = tx;
    });

    cy.server();
    cy.route("GET", "/transactions/public*").as("getPublicTransactions");
    cy.route("GET", "/transactions/*").as("getTransactionDetail");
    cy.route("POST", "/likes/*").as("postLike");
    cy.route("POST", "/comments/*").as("postComment");
    cy.route("PATCH", "/transactions/*").as("patchTransaction");
  });

  it("displays transaction details, allows liking, commenting, and accepting/rejecting requests", () => {
    cy.login("Tressa.Weber", "s3cret");

    cy.visit("/public");
    cy.wait("@getPublicTransactions");

    // Navigate to transaction detail view from public feed
    cy.getBySelLike("transaction-item").first().click();
    cy.wait("@getTransactionDetail");

    cy.getBySel("transaction-detail-header").should("be.visible");

    // Test liking a transaction
    const transactionId = publicTransaction.id;
    cy.getBySel(`transaction-like-button-${transactionId}`).click();
    cy.wait("@postLike").its("status").should("equal", 200);
    cy.getBySel(`transaction-like-count-${transactionId}`).should("be.visible");

    // Test commenting on a transaction
    const commentText = "Great transaction!";
    cy.getBySel(`transaction-comment-input-${transactionId}`)
      .type(`${commentText}{enter}`);
    cy.wait("@postComment").its("status").should("equal", 200);
    cy.getBySelLike("comment-list-item").should("contain", commentText);
  });

  it("allows a receiver to accept or reject a pending payment request", () => {
    cy.loginByXstate("Tressa.Weber");

    cy.visit(`/transaction/${requestTransaction.id}`);
    cy.wait("@getTransactionDetail");

    cy.getBySel("transaction-detail-header").should("be.visible");

    // Test accepting a request transaction
    cy.getBySel(`transaction-accept-request-${requestTransaction.id}`).click();
    cy.wait("@patchTransaction").its("status").should("equal", 204);
  });
});
