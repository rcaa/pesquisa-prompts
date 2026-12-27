/// <reference types="cypress" />

describe("Transaction View", () => {
  let testUser: any;
  let anotherUser: any;
  let transaction: any;
  let requestTransaction: any;

  beforeEach(() => {
    cy.task("db:seed");

    cy.database("find", "users", { username: "Telly.Hoeger" }).then((user) => {
      testUser = user;
    });

    cy.database("find", "users", { username: "Katharina_Schuppe" }).then((user) => {
      anotherUser = user;
    });

    cy.database("find", "transactions", { senderId: "Telly.Hoeger" }).then((tx) => {
      transaction = tx;
    });

    cy.database("find", "transactions", {
      receiverId: "Telly.Hoeger",
      status: "pending",
    }).then((tx) => {
      requestTransaction = tx;
    });
  });

  it("displays transaction details, likes a transaction, and adds a comment", () => {
    cy.login(testUser.username, "s3cret");

    cy.server();
    cy.route("GET", `/transactions/${transaction.id}`).as("getTransaction");
    cy.route("POST", `/likes/${transaction.id}`).as("postLike");
    cy.route("POST", `/comments/${transaction.id}`).as("postComment");
    cy.route("GET", `/likes/${transaction.id}`).as("getLikes");
    cy.route("GET", `/comments/${transaction.id}`).as("getComments");

    cy.visit(`/transaction/${transaction.id}`);

    cy.wait("@getTransaction");
    cy.getBySel("transaction-detail-header").should("be.visible");
    cy.getBySel(`transaction-item-${transaction.id}`).should("be.visible");

    cy.getBySel(`transaction-like-button-${transaction.id}`).click();
    cy.wait("@postLike").its("status").should("equal", 200);
    cy.wait("@getLikes");

    cy.getBySel(`transaction-like-count-${transaction.id}`).should("contain", "1");

    cy.getBySel(`transaction-comment-input-${transaction.id}`)
      .type("Great job on this!{enter}");

    cy.wait("@postComment").its("status").should("equal", 200);
    cy.wait("@getComments");

    cy.getBySelLike("comment-list-item").should("contain", "Great job on this!");
  });

  it("allows the receiver of a pending payment request to accept the request", () => {
    cy.login(testUser.username, "s3cret");

    cy.server();
    cy.route("GET", `/transactions/${requestTransaction.id}`).as("getRequestTransaction");
    cy.route("PATCH", `/transactions/${requestTransaction.id}`).as("updateTransaction");

    cy.visit(`/transaction/${requestTransaction.id}`);

    cy.wait("@getRequestTransaction");
    cy.getBySel("transaction-detail-header").should("be.visible");
    cy.getBySel(`transaction-accept-request-${requestTransaction.id}`)
      .should("be.visible")
      .click();

    cy.wait("@updateTransaction").its("status").should("equal", 204);
    cy.getBySel(`transaction-accept-request-${requestTransaction.id}`).should("not.be.visible");
  });

  it("allows the receiver of a pending payment request to reject the request", () => {
    cy.login(testUser.username, "s3cret");

    cy.server();
    cy.route("GET", `/transactions/${requestTransaction.id}`).as("getRequestTransaction");
    cy.route("PATCH", `/transactions/${requestTransaction.id}`).as("updateTransaction");

    cy.visit(`/transaction/${requestTransaction.id}`);

    cy.wait("@getRequestTransaction");
    cy.getBySel("transaction-detail-header").should("be.visible");
    cy.getBySel(`transaction-reject-request-${requestTransaction.id}`)
      .should("be.visible")
      .click();

    cy.wait("@updateTransaction").its("status").should("equal", 204);
    cy.getBySel(`transaction-reject-request-${requestTransaction.id}`).should("not.be.visible");
  });
});
