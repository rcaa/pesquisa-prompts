describe("Transaction View", () => {
  beforeEach(() => {
    cy.task("db:seed");
    cy.server();
    cy.route("GET", "/transactions/*").as("getTransaction");
    cy.route("POST", "/likes/*").as("postLike");
    cy.route("POST", "/comments/*").as("postComment");
    cy.route("PATCH", "/transactions/*").as("updateTransaction");
  });

  it("renders transaction details and allows a user to like a transaction", () => {
    cy.loginByXstate("taate");

    cy.database("find", "transactions", {}).then((transaction: any) => {
      cy.visit(`/transaction/${transaction.id}`);
      cy.wait("@getTransaction");

      cy.getBySel("transaction-detail-header").should("be.visible");
      cy.getBySel(`transaction-item-${transaction.id}`).should("be.visible");

      cy.getBySel(`transaction-like-count-${transaction.id}`).then(($likeCount) => {
        const initialLikes = parseInt($likeCount.text().trim(), 10) || 0;

        cy.getBySel(`transaction-like-button-${transaction.id}`).click();
        cy.wait("@postLike");

        cy.getBySel(`transaction-like-count-${transaction.id}`).should(
          "contain",
          initialLikes + 1
        );
        cy.getBySel(`transaction-like-button-${transaction.id}`).should("be.disabled");
      });
    });
  });

  it("allows a user to add a comment to a transaction", () => {
    cy.loginByXstate("taate");

    cy.database("find", "transactions", {}).then((transaction: any) => {
      cy.visit(`/transaction/${transaction.id}`);
      cy.wait("@getTransaction");

      const commentText = "Great transaction! Thanks!";
      cy.getBySelLike(`transaction-comment-input-${transaction.id}`)
        .type(`${commentText}{enter}`);

      cy.wait("@postComment");

      cy.getBySelLike("comment-list-item")
        .should("be.visible")
        .and("contain", commentText);
    });
  });

  it("allows the receiver to accept a payment request transaction", () => {
    // Find a pending request where a specific user is the receiver
    cy.database("find", "transactions", {
      transactionType: "request",
      status: "pending",
    }).then((transaction: any) => {
      cy.database("find", "users", { id: transaction.receiverId }).then((receiver: any) => {
        cy.loginByXstate(receiver.username);

        cy.visit(`/transaction/${transaction.id}`);
        cy.wait("@getTransaction");

        cy.getBySel(`transaction-accept-request-${transaction.id}`)
          .should("be.visible")
          .click();

        cy.wait("@updateTransaction");
        cy.getBySel(`transaction-accept-request-${transaction.id}`).should("not.be.visible");
      });
    });
  });
});
