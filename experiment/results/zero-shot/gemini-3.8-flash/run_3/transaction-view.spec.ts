describe("Transaction View", () => {
  beforeEach(() => {
    cy.task("db:seed");

    cy.server();
    cy.route("GET", "**/transactions*").as("getTransactions");
    cy.route("GET", "**/transactions/*").as("getTransaction");
    cy.route("PATCH", "**/transactions/*").as("updateTransaction");
    cy.route("POST", "**/comments/*").as("createComment");
    cy.route("POST", "**/likes/*").as("createLike");
  });

  it("transactions navigation", () => {
    cy.database("find", "users").then((user: any) => {
      cy.loginByXstate(user.username);
    });

    cy.getBySel("list-skeleton").should("not.be.visible");
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

    cy.getBySelLike("transaction-item").first().click({ force: true });

    cy.location("pathname").should("match", /\/transaction\/[a-zA-Z0-9_-]+/);
    cy.getBySel("transaction-detail-header").should("be.visible").and("contain", "Transaction Detail");
    cy.getBySelLike("transaction-amount").should("be.visible");
  });

  it("likes a transaction", () => {
    cy.database("find", "transactions", {}).then((transaction: any) => {
      cy.database("filter", "users", {}).then((users: any[]) => {
        const likedUserIds = (transaction.likes || []).map((like: any) => like.userId);
        const unlikedUser = users.find((user: any) => !likedUserIds.includes(user.id));

        cy.loginByXstate(unlikedUser.username);
        cy.visit(`/transaction/${transaction.id}`);

        cy.getBySel("transaction-detail-header").should("be.visible");
        cy.getBySel(`transaction-like-button-${transaction.id}`).should("be.enabled");

        cy.getBySel(`transaction-like-count-${transaction.id}`).then(($count) => {
          const initialLikeCount = parseInt($count.text().trim(), 10) || 0;

          cy.getBySel(`transaction-like-button-${transaction.id}`).click();
          cy.wait("@createLike");

          cy.getBySel(`transaction-like-count-${transaction.id}`).should(
            "contain",
            (initialLikeCount + 1).toString()
          );
          cy.getBySel(`transaction-like-button-${transaction.id}`).should("be.disabled");
        });
      });
    });
  });

  it("comments on a transaction", () => {
    cy.database("find", "transactions", {}).then((transaction: any) => {
      cy.database("find", "users", { id: transaction.senderId }).then((user: any) => {
        cy.loginByXstate(user.username);
        cy.visit(`/transaction/${transaction.id}`);

        cy.getBySel("transaction-detail-header").should("be.visible");

        const commentText = "Great transaction, thank you!";
        cy.getBySel(`transaction-comment-input-${transaction.id}`).type(`${commentText}{enter}`);
        cy.wait("@createComment");

        cy.getBySelLike("comment-list-item").should("contain", commentText);
      });
    });
  });

  it("accepts a transaction request", () => {
    cy.database("filter", "transactions", { requestStatus: "pending" }).then(
      (transactions: any[]) => {
        const pendingTransaction = transactions[0];

        cy.database("find", "users", { id: pendingTransaction.receiverId }).then(
          (receiverUser: any) => {
            cy.loginByXstate(receiverUser.username);
            cy.visit(`/transaction/${pendingTransaction.id}`);

            cy.getBySel("transaction-detail-header").should("be.visible");
            cy.getBySel(`transaction-accept-request-${pendingTransaction.id}`)
              .should("be.visible")
              .click();

            cy.wait("@updateTransaction");

            cy.getBySel(`transaction-accept-request-${pendingTransaction.id}`).should("not.exist");
            cy.getBySel(`transaction-reject-request-${pendingTransaction.id}`).should("not.exist");
          }
        );
      }
    );
  });

  it("rejects a transaction request", () => {
    cy.database("filter", "transactions", { requestStatus: "pending" }).then(
      (transactions: any[]) => {
        const pendingTransaction = transactions[0];

        cy.database("find", "users", { id: pendingTransaction.receiverId }).then(
          (receiverUser: any) => {
            cy.loginByXstate(receiverUser.username);
            cy.visit(`/transaction/${pendingTransaction.id}`);

            cy.getBySel("transaction-detail-header").should("be.visible");
            cy.getBySel(`transaction-reject-request-${pendingTransaction.id}`)
              .should("be.visible")
              .click();

            cy.wait("@updateTransaction");

            cy.getBySel(`transaction-accept-request-${pendingTransaction.id}`).should("not.exist");
            cy.getBySel(`transaction-reject-request-${pendingTransaction.id}`).should("not.exist");
          }
        );
      }
    );
  });

  it("does not display accept/reject buttons on completed request", () => {
    cy.database("filter", "transactions", { status: "complete" }).then((transactions: any[]) => {
      const completedTransaction = transactions[0];

      cy.database("find", "users", { id: completedTransaction.receiverId }).then(
        (receiverUser: any) => {
          cy.loginByXstate(receiverUser.username);
          cy.visit(`/transaction/${completedTransaction.id}`);

          cy.getBySel("transaction-detail-header").should("be.visible");
          cy.getBySel(`transaction-accept-request-${completedTransaction.id}`).should("not.exist");
          cy.getBySel(`transaction-reject-request-${completedTransaction.id}`).should("not.exist");
        }
      );
    });
  });

  it("does not display accept/reject buttons for transaction request sender", () => {
    cy.database("filter", "transactions", { requestStatus: "pending" }).then(
      (transactions: any[]) => {
        const pendingTransaction = transactions[0];

        cy.database("find", "users", { id: pendingTransaction.senderId }).then(
          (senderUser: any) => {
            cy.loginByXstate(senderUser.username);
            cy.visit(`/transaction/${pendingTransaction.id}`);

            cy.getBySel("transaction-detail-header").should("be.visible");
            cy.getBySel(`transaction-accept-request-${pendingTransaction.id}`).should("not.exist");
            cy.getBySel(`transaction-reject-request-${pendingTransaction.id}`).should("not.exist");
          }
        );
      }
    );
  });
});
