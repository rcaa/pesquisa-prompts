/// <reference types="cypress" />

describe("Transaction View", () => {
  const { apiUrl } = Cypress.env();

  beforeEach(() => {
    cy.task("db:seed");
    cy.loginByApi("Katharina_Bernier").then((res) => {
      const userId = res.body.user.id;
      cy.visit(`/transaction/public`);
    });
  });

  it("should display transaction details and allow liking a transaction", () => {
    cy.server();
    cy.route("POST", `${apiUrl}/likes/*`).as("postLike");
    cy.route("GET", `${apiUrl}/transactions/*`).as("getTransaction");

    cy.getBySelLike("transaction-item").first().click();
    cy.wait("@getTransaction");

    cy.getBySel("transaction-detail-header").should("be.visible");
    
    cy.getBySelLike("transaction-like-button").first().click();
    cy.wait("@postLike").its("status").should("equal", 200);
    
    cy.getBySelLike("transaction-like-count").first().should("not.contain", "0");
  });

  it("should allow adding a comment to a transaction", () => {
    const commentText = "Great job on the payment!";
    cy.server();
    cy.route("POST", `${apiUrl}/comments/*`).as("postComment");

    cy.getBySelLike("transaction-item").first().click();
    
    cy.getBySelLike("transaction-comment-input").type(`${commentText}{enter}`);
    cy.wait("@postComment").its("status").should("equal", 200);
    
    cy.getBySelLike("comment-list-item").should("contain", commentText);
  });

  it("should allow accepting a payment request", () => {
    // Find a transaction that is a request (pending)
    cy.database("find", "transactions", { status: "pending" }).then((transaction: any) => {
      cy.visit(`/transaction/${transaction.id}`);
      
      cy.server();
      cy.route("PATCH", `${apiUrl}/transactions/${transaction.id}`).as("updateTransaction");

      cy.getBySel(`transaction-accept-request-${transaction.id}`).click();
      
      cy.wait("@updateTransaction").its("status").should("equal", 204);
      cy.getBySel(`transaction-accept-request-${transaction.id}`).should("not.exist");
    });
  });

  it("should allow rejecting a payment request", () => {
    cy.database("find", "transactions", { status: "pending" }).then((transaction: any) => {
      cy.visit(`/transaction/${transaction.id}`);
      
      cy.server();
      cy.route("PATCH", `${apiUrl}/transactions/${transaction.id}`).as("updateTransaction");

      cy.getBySel(`transaction-reject-request-${transaction.id}`).click();
      
      cy.wait("@updateTransaction").its("status").should("equal", 204);
      cy.getBySel(`transaction-reject-request-${transaction.id}`).should("not.exist");
    });
  });
});
