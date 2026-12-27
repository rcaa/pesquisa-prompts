describe("Transaction View", () => {
  let testUser: any;
  let anotherUser: any;

  beforeEach(() => {
    cy.task("db:seed");

    // Retrieve test users from database to run dynamic scenarios
    cy.database("find", "users", { username: "heath93" }).then((user) => {
      testUser = user;
    });
    cy.database("find", "users", { username: "telly.hoeger" }).then((user) => {
      anotherUser = user;
    });
  });

  it("displays transaction details, allows liking a transaction, and adding a comment", () => {
    // Seed/find a public transaction for heath93
    cy.database("find", "transactions", { senderId: testUser.id }).then((transaction: any) => {
      cy.loginByXstate(testUser.username);
      cy.visit(`/transaction/${transaction.id}`);

      cy.getBySel("transaction-detail-header").should("be.visible");
      cy.getBySel(`transaction-item-${transaction.id}`).should("be.visible");

      // Like transaction
      cy.getBySel(`transaction-like-count-${transaction.id}`).then(($count) => {
        const initialLikes = parseInt($count.text().trim(), 10);
        cy.getBySel(`transaction-like-button-${transaction.id}`).click();
        cy.getBySel(`transaction-like-count-${transaction.id}`).should(
          "contain",
          initialLikes + 1
        );
        cy.getBySel(`transaction-like-button-${transaction.id}`).should("be.disabled");
      });

      // Add comment
      const commentText = "Great transaction! Thanks!";
      cy.getBySel(`transaction-comment-input-${transaction.id}`)
        .type(`${commentText}{enter}`);

      cy.getBySelLike("comment-list-item").should("contain", commentText);
    });
  });

  it("allows the receiver to accept a payment request", () => {
    // Create a pending request where anotherUser requests money from testUser
    cy.database("find", "bankAccounts", { userId: testUser.id }).then((bankAccount: any) => {
      cy.createTransaction({
        transactionType: "request",
        amount: 5000,
        description: "Dinner request",
        sender: anotherUser,
        receiver: testUser,
        bankAccountId: bankAccount.id,
      }).then((response: any) => {
        const transactionId = response.transaction.id;

        cy.loginByXstate(testUser.username);
        cy.visit(`/transaction/${transactionId}`);

        cy.getBySel(`transaction-accept-request-${transactionId}`).should("be.visible");
        cy.getBySel(`transaction-accept-request-${transactionId}`).click();
        cy.getBySel(`transaction-accept-request-${transactionId}`).should("not.be.visible");
      });
    });
  });

  it("allows the receiver to reject a payment request", () => {
    cy.database("find", "bankAccounts", { userId: testUser.id }).then((bankAccount: any) => {
      cy.createTransaction({
        transactionType: "request",
        amount: 3500,
        description: "Movie tickets request",
        sender: anotherUser,
        receiver: testUser,
        bankAccountId: bankAccount.id,
      }).then((response: any) => {
        const transactionId = response.transaction.id;

        cy.loginByXstate(testUser.username);
        cy.visit(`/transaction/${transactionId}`);

        cy.getBySel(`transaction-reject-request-${transactionId}`).should("be.visible");
        cy.getBySel(`transaction-reject-request-${transactionId}`).click();
        cy.getBySel(`transaction-reject-request-${transactionId}`).should("not.be.visible");
      });
    });
  });
});
