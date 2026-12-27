describe("Bank Accounts", () => {
  let currentUser: any;

  beforeEach(() => {
    cy.task("db:seed");
    cy.database("find", "users", {}).then((user: any) => {
      currentUser = user;
      cy.loginByXstate(currentUser.username);
    });
  });

  it("should render the bank accounts list for the logged-in user", () => {
    cy.visit("/bankaccounts");
    cy.getBySel("bankaccount-list").should("be.visible");

    cy.database("find", "bankaccounts", { userId: currentUser.id }).then((account: any) => {
      if (account) {
        cy.getBySel(`bankaccount-list-item-${account.id}`).should("be.visible");
      }
    });
  });

  it("should navigate to create bank account form and create a new bank account", () => {
    cy.visit("/bankaccounts");
    cy.getBySel("bankaccount-new").click();
    cy.location("pathname").should("eq", "/bankaccounts/new");

    cy.getBySel("bankaccount-bankName-input").type("First National Bank");
    cy.getBySel("bankaccount-routingNumber-input").type("123456789");
    cy.getBySel("bankaccount-accountNumber-input").type("987654321");

    cy.getBySel("bankaccount-submit").should("not.be.disabled").click();

    cy.location("pathname").should("eq", "/bankaccounts");
    cy.getBySel("bankaccount-list").should("contain", "First National Bank");
  });

  it("should display form validation errors for invalid inputs when creating a bank account", () => {
    cy.visit("/bankaccounts/new");

    cy.getBySel("bankaccount-submit").should("be.disabled");

    // Bank name validation (< 5 characters)
    cy.getBySel("bankaccount-bankName-input").type("Bank").blur();
    cy.contains("Must contain at least 5 characters").should("be.visible");

    // Routing number validation (!= 9 digits)
    cy.getBySel("bankaccount-routingNumber-input").type("12345678").blur();
    cy.contains("Must contain a valid routing number").should("be.visible");

    // Account number validation (< 9 digits)
    cy.getBySel("bankaccount-accountNumber-input").type("1234567").blur();
    cy.contains("Must contain at least 9 digits").should("be.visible");

    cy.getBySel("bankaccount-submit").should("be.disabled");
  });

  it("should soft-delete an existing bank account", () => {
    cy.visit("/bankaccounts");
    cy.getBySel("bankaccount-list").should("be.visible");

    cy.getBySelLike("bankaccount-list-item-")
      .first()
      .within(() => {
        cy.getBySel("bankaccount-delete").click();
      });

    cy.getBySelLike("bankaccount-list-item-")
      .first()
      .should("contain", "(Deleted)");
  });

  it("should display empty state when user has no bank accounts", () => {
    cy.database("filter", "bankaccounts", { userId: currentUser.id }).then((accounts: any[]) => {
      accounts.forEach((account) => {
        cy.request("DELETE", `${Cypress.env("apiUrl")}/bankAccounts/${account.id}`);
      });
    });

    cy.visit("/bankaccounts");
    cy.getBySel("empty-list-header").should("contain", "No Bank Accounts");
  });
});
